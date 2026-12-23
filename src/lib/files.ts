import { isIos } from './platform';

/**
 * Hands a file to the person: the share sheet on iPhones (home-screen apps can't download), a normal
 * download everywhere else. Gives false when they closed the share sheet without saving.
 */
export async function giveFile(name: string, content: string, type: string): Promise<boolean> {
  const file = new File([content], name, { type });
  if (isIos() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if ((error as DOMException).name === 'AbortError') return false;
      throw error;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
