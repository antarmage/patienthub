declare module "@paddlejs-models/ocr" {
  export function init(detectionModel: string, recognitionModel: string): Promise<void>;
  export function recognize(image: HTMLImageElement): Promise<{ text: string[] }>;
}
