import { fitOrderedRatings, orderedValue, type OrderedObservation } from '../../../src/lib/social/taste-v2-ordinal';

export type Observed = {words:string[]; stars:number};
export const questions = {
  liked: (stars:number) => stars >= 4,
  favourite: (stars:number) => stars === 5,
  dislike: (stars:number) => stars <= 2.5,
};
export type Question = keyof typeof questions;

export function compare(records: Observed[]) {
  // Identical observed labels, features, regularisation and support for all fits.
  const counts = new Map<string,number>();
  for (const row of records) for (const word of new Set(row.words)) counts.set(word,(counts.get(word) ?? 0)+1);
  const words = [...counts].filter(([,n])=>n>=2).map(([label])=>label);
  const vocabulary = new Map(words.map((key,i)=>[key,i]));
  function design(labels:string[]) {
    const selected = [...new Set(labels)].filter(label=>vocabulary.has(label));
    const dimensions = selected.map(label=>label.split(':',1)[0]);
    return {indices:selected.map(label=>vocabulary.get(label)!),
      values:dimensions.map(f=>1/Math.sqrt(dimensions.filter(other=>other===f).length))};
  }
  const input:OrderedObservation[]=records.map(r=>({...design(r.words), rating:r.stars, mass:1}));
  const heads = Object.keys(questions) as Question[];
  const levels = [...new Set(records.map(r=>r.stars))].sort((a,b)=>a-b);
  const joint = levels.length > 1 ? fitOrderedRatings(input,words,levels) : undefined;
  function binary(q:Question) {
    const training = input.map(row=>({...row,rating:Number(questions[q](row.rating))}));
    if (training.every(r=>r.rating===training[0].rating)) return;
    return fitOrderedRatings(training,words,[0,1]);
  }
  const models = new Map(heads.map(q=>[q,binary(q)]));
  const sigmoid = (x:number) => 1 / (1 + Math.exp(-x));
  return (labels:string[]) => {
    const {indices,values}=design(labels);
    const latent = (model:NonNullable<typeof joint>) =>
      indices.reduce((s,k,i)=>s+model.coefficients[words[k]]*values[i],0);
    const value=joint ? latent(joint) : 0;
    const score=joint ? orderedValue(joint,value) : levels[0]*20;
    return heads.map(name=>{
      const separate=models.get(name);
      const lower=name==='dislike';
      const first=levels.findIndex(stars=>questions[name](stars)!==lower);
      const rate=records.filter(r=>questions[name](r.stars)).length/records.length;
      const boundary=joint && first>0 ? sigmoid(value-joint.thresholds[first-1]) : undefined;
      const pooled=boundary===undefined ? rate : lower ? 1-boundary : boundary;
      const split=separate ? sigmoid(latent(separate)-separate.thresholds[0]) : rate;
      // Each fit can only emit a constant if all previous outcomes agree.
      return {name,score:lower ? 100-score : score, pooled, split, rate};
    });
  };
}
