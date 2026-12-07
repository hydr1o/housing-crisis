/**
 * The parts of WebEyeTrack's API this site uses. tsconfig maps `webeyetrack` to the real
 * vendor/webeyetrack/dist/index.d.ts first and falls back to this file while dist is not built,
 * so type checking works either way.
 */
export interface GazeResult {
  facialLandmarks?: unknown[]
  normPog?: number[]
  gazeState?: string
}
export declare class WebcamClient {
  constructor(videoElementId: string)
  stopWebcam(): void
}
export declare class WebEyeTrackProxy {
  constructor(webcam: WebcamClient)
  onGazeResults: (result: GazeResult) => void
  status: string
}
