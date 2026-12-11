import JSZip from 'jszip';
import { triggerBlobDownload } from './zip';
export {
  buildIsolatedNewTabShellHtml,
  buildStandaloneProjectSrcDoc,
  type StandalonePreviewOptions,
} from './previewRenderer';

export function downloadSingleSourceFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  triggerBlobDownload(blob, filename);
}

export async function exportTemplateProjectZip(project: {
  title: string;
  slug: string;
  description?: string;
  htmlCode: string;
  cssCode: string;
  jsCode: string;
}): Promise<Blob> {
  const zip = new JSZip();
  const root = zip.folder(project.slug || 'codelab-project')!;

  const htmlHasCssLink = /styles\.css/i.test(project.htmlCode);
  const htmlHasJsLink = /script\.js|app\.js/i.test(project.htmlCode);

  let indexHtml = project.htmlCode;
  if (!/<html\b/i.test(indexHtml)) {
    indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${project.title}</title>
  ${project.cssCode ? '<link rel="stylesheet" href="./styles.css" />' : ''}
</head>
<body>
${project.htmlCode}
${project.jsCode ? '<script src="./script.js"></script>' : ''}
</body>
</html>`;
  } else {
    if (project.cssCode && !htmlHasCssLink && /<\/head>/i.test(indexHtml)) {
      indexHtml = indexHtml.replace(/<\/head>/i, '  <link rel="stylesheet" href="./styles.css" />\n</head>');
    }
    if (project.jsCode && !htmlHasJsLink && /<\/body>/i.test(indexHtml)) {
      indexHtml = indexHtml.replace(/<\/body>/i, '  <script src="./script.js"></script>\n</body>');
    }
  }

  root.file('index.html', indexHtml);
  if (project.cssCode) root.file('styles.css', project.cssCode);
  if (project.jsCode) root.file('script.js', project.jsCode);
  root.file(
    'README.md',
    `# ${project.title}\n\n${project.description || ''}\n\nExported from CodeLab AI.\n`
  );

  return zip.generateAsync({ type: 'blob' });
}
