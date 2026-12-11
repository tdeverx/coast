import type {SegmentOption} from './filters';
/** Loading owners leave options enabled until their content is known. */
export function enabledSegment(options:SegmentOption[],value:string) {
  return options.find(option=>option.value===value)?.disabled ? options.find(option=>!option.disabled)?.value??value : value;
}
