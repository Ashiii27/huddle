/** The contents of a file the phone or browser just gave us. */
export async function readFile(uri: string): Promise<ArrayBuffer> {
  return (await fetch(uri)).arrayBuffer();
}

/** Only has to be unique within your own folder. Privacy comes from the bucket's rules, not the name. */
export function newFileName(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12).padEnd(10, '0')}.jpg`;
}
