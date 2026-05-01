declare module 'flubber' {
  export function interpolate(
    fromPath: string,
    toPath: string,
    options?: {
      maxSegmentLength?: number
      string?: boolean
    },
  ): (t: number) => string

  export function separate(pathString: string): string[]
  export function combine(pathStrings: string[]): string
  export function interpolateAll(
    fromPaths: string[],
    toPaths: string[],
    options?: { single?: boolean },
  ): (t: number) => string[]

  export function splitPathString(pathString: string): string[][]
  export function toPathString(ring: string[][]): string

  export function fromCircle(
    cx: number,
    cy: number,
    r: number,
  ): string
  export function toCircle(
    fromShape: string,
    cx: number,
    cy: number,
    r: number,
  ): (t: number) => string
  export function fromRect(x: number, y: number, width: number, height: number): string
  export function toRect(
    fromShape: string,
    x: number,
    y: number,
    width: number,
    height: number,
  ): (t: number) => string
}
