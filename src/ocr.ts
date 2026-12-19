type OcrResult = { data: { text: string; confidence: number } }
type OcrWorker = { recognize(image: HTMLCanvasElement): Promise<OcrResult>; terminate(): Promise<void> }
type TesseractApi = { createWorker(language: string): Promise<OcrWorker> }

declare global {
  interface Window { Tesseract?: TesseractApi }
}

const SCRIPT_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@7/dist/tesseract.min.js"
let scriptPromise: Promise<TesseractApi> | undefined

function loadTesseract(): Promise<TesseractApi> {
  if (window.Tesseract) return Promise.resolve(window.Tesseract)
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-bizpoint-tesseract]')
      const script = existing ?? document.createElement("script")
      const fail = () => { scriptPromise = undefined; reject(new Error("The free OCR engine could not be loaded. Check your internet connection and retry.")) }
      script.addEventListener("error", fail, { once: true })
      script.addEventListener("load", () => {
        if (window.Tesseract) resolve(window.Tesseract)
        else fail()
      }, { once: true })
      if (!existing) {
        script.src = SCRIPT_URL
        script.async = true
        script.dataset.bizpointTesseract = "true"
        document.head.appendChild(script)
      }
    })
  }
  return scriptPromise
}

export async function createEnglishOcrWorker(): Promise<OcrWorker> {
  const api = await loadTesseract()
  return api.createWorker("eng")
}
