declare module 'imagetracerjs' {
  export type ImageDataLike = {
    width: number;
    height: number;
    data: Uint8Array | Buffer | number[];
  };

  export type ImageTracerOptions = Record<string, unknown> | string;

  export function imagedataToSVG(
    imagedata: ImageDataLike,
    options?: ImageTracerOptions,
  ): string;

  const ImageTracer: {
    imagedataToSVG: typeof imagedataToSVG;
  };

  export default ImageTracer;
}
