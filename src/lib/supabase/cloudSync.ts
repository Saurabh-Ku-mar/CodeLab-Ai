import { detectLanguageFromPath } from '../languages';
import type { Project, ProjectFile, ProjectRuntimeMode } from '../../types/ide';
import { getSupabaseClient } from './client';

export interface CloudProjectSummary {
  id: string;
  local_id: string | null;
  name: string;
  description: string;
  template_id: string;
  runtime_mode: string;
  entry_html_path: string | null;
  is_public: boolean;
  updated_at: string;
  created_at: string;
}

export async function listCloudProjects(): Promise<CloudProjectSummary[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not connected.');
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) throw new Error('Sign in to list cloud projects.');

  const { data, error } = await client
    .from('projects')
    .select('id, local_id, name, description, template_id, runtime_mode, entry_html_path, is_public, updated_at, created_at')
    .eq('user_id', authData.user.id)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as CloudProjectSummary[];
}

export async function pushProjectToCloud(project: Project, isPublic = false): Promise<string> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not connected.');
  const { data: authData } = await client.auth.getUser();
  const user = authData.user;
  if (!user) throw new Error('Sign in to sync projects to the cloud.');

  // Check if a cloud project already maps to this local project id
  const { data: existing } = await client
    .from('projects')
    .select('id, updated_at')
    .eq('user_id', user.id)
    .eq('local_id', project.id)
    .maybeSingle();

  let cloudProjectId = existing?.id as string | undefined;

  if (cloudProjectId) {
    const cloudTime = new Date(existing!.updated_at as string).getTime();
    if (cloudTime > project.updatedAt + 2000) {
      throw new Error(
        'Cloud copy has newer edits than your local copy. Pull from cloud first or duplicate before overwriting.'
      );
    }
    const { error: updErr } = await client
      .from('projects')
      .update({
        name: project.name,
        description: project.description,
        runtime_mode: project.runtimeMode,
        entry_html_path: project.entryHtmlPath ?? null,
        is_public: isPublic,
        updated_at: new Date(project.updatedAt).toISOString(),
      })
      .eq('id', cloudProjectId)
      .eq('user_id', user.id);
    if (updErr) throw updErr;
  } else {
    const { data: inserted, error: insErr } = await client
      .from('projects')
      .insert({
        user_id: user.id,
        local_id: project.id,
        name: project.name,
        description: project.description,
        template_id: project.templateId,
        runtime_mode: project.runtimeMode,
        entry_html_path: project.entryHtmlPath ?? null,
        is_public: isPublic,
        updated_at: new Date(project.updatedAt).toISOString(),
      })
      .select('id')
      .single();
    if (insErr) throw insErr;
    cloudProjectId = inserted.id as string;
  }

  // Upsert files and remove deleted ones
  const { error: delErr } = await client
    .from('project_files')
    .delete()
    .eq('project_id', cloudProjectId);
  if (delErr) throw delErr;

  if (project.files.length > 0) {
    const rows = project.files.map((f) => ({
      project_id: cloudProjectId,
      path: f.path,
      name: f.name,
      language: f.language,
      content: f.content,
      updated_at: new Date(f.updatedAt).toISOString(),
    }));
    const { error: fileErr } = await client.from('project_files').insert(rows);
    if (fileErr) throw fileErr;
  }

  // Record cloud version snapshot
  await client.from('project_versions').insert({
    project_id: cloudProjectId,
    label: `Sync ${new Date().toLocaleTimeString()}`,
    files_snapshot: project.files,
    created_by: user.id,
  });

  return cloudProjectId;
}

export async function pullProjectFromCloud(cloudProjectId: string): Promise<Project> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not connected.');

  const { data: proj, error: projErr } = await client
    .from('projects')
    .select('*')
    .eq('id', cloudProjectId)
    .single();
  if (projErr) throw projErr;

  const { data: files, error: fileErr } = await client
    .from('project_files')
    .select('*')
    .eq('project_id', cloudProjectId);
  if (fileErr) throw fileErr;

  const now = Date.now();
  const mappedFiles: ProjectFile[] = (files ?? []).map((f: Record<string, unknown>, idx: number) => {
    const p = String(f.path);
    return {
      id: `cloud_${now}_${idx}`,
      path: p,
      name: String(f.name || p.split('/').pop() || p),
      language: (String(f.language) as ProjectFile['language']) || detectLanguageFromPath(p),
      content: String(f.content ?? ''),
      updatedAt: f.updated_at ? new Date(String(f.updated_at)).getTime() : now,
    };
  });

  const folders = new Set<string>();
  for (const f of mappedFiles) {
    const parts = f.path.split('/');
    for (let i = 1; i < parts.length; i++) {
      folders.add(parts.slice(0, i).join('/'));
    }
  }

  const firstPath = mappedFiles[0]?.path || '';
  return {
    id: (proj.local_id as string) || `proj_cloud_${proj.id}`,
    name: String(proj.name),
    description: String(proj.description || ''),
    templateId: String(proj.template_id || 'cloud'),
    createdAt: new Date(String(proj.created_at)).getTime(),
    updatedAt: new Date(String(proj.updated_at)).getTime(),
    files: mappedFiles,
    folders: Array.from(folders).sort(),
    openTabs: firstPath ? [firstPath] : [],
    activeFilePath: firstPath,
    entryHtmlPath: proj.entry_html_path ? String(proj.entry_html_path) : undefined,
    runtimeMode: (String(proj.runtime_mode || 'web') as ProjectRuntimeMode),
  };
}

export async function deleteCloudProject(cloudProjectId: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not connected.');
  const { data: authData } = await client.auth.getUser();
  if (!authData.user) throw new Error('Sign in required.');

  const { error } = await client
    .from('projects')
    .delete()
    .eq('id', cloudProjectId)
    .eq('user_id', authData.user.id);
  if (error) throw error;
}
