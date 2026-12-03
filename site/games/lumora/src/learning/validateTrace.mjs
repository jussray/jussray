/**
 * Lumora tracing validator, v2. Geometry-only and deterministic.
 * Compare ordered, arc-length-normalized paths to handle overlapping glyphs (B).
 * This is a learning-game heuristic, not handwriting recognition.
 */
export function validateTrace(stroke, guide, options = {}) {
  const tolerance = options.tolerance ?? 30;
  const minSamples = options.minSamples ?? 12;
  const validPoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
  if (!Array.isArray(stroke) || !Array.isArray(guide) ||
      stroke.length < minSamples || guide.length < 2 ||
      !stroke.every(validPoint) || !guide.every(validPoint) ||
      !Number.isFinite(tolerance) || tolerance <= 0 ||
      !Number.isInteger(minSamples) || minSamples < 2) return false;
  const length = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
  if (length(stroke[0],guide[0]) > tolerance ||
      length(stroke.at(-1),guide.at(-1)) > tolerance) return false;
  const measure = points => {
    let total=0, acc=[0];
    for(let i=1;i<points.length;i++){
      const segment=length(points[i-1],points[i]);
      if(!Number.isFinite(segment))return null;
      total+=segment; acc.push(total);
    }
    return total>0?{total,acc}:null;
  };
  const a=measure(stroke), b=measure(guide);
  if(!a||!b || b.acc.some((d,i)=>i>0 && d===b.acc[i-1]))return false;
  // Wildly different path lengths mean the pupil skipped sections or scribbled.
  if(Math.abs(a.total-b.total)>Math.max(tolerance*2,b.total*.18))return false;
  // Reject huge pointer jumps across long portions of the glyph.
  const maxStep=Math.max(tolerance*1.6,b.total*.14);
  if(stroke.some((p,i)=>i>0 && length(p,stroke[i-1])>maxStep))return false;
  const at=(points,measured,f)=>{
    const d=f*measured.total;
    let i=1;
    while(i<measured.acc.length-1 && measured.acc[i]<d)i++;
    const seg=measured.acc[i]-measured.acc[i-1];
    const t=seg>0?(d-measured.acc[i-1])/seg:0;
    return [points[i-1][0]+(points[i][0]-points[i-1][0])*t,
            points[i-1][1]+(points[i][1]-points[i-1][1])*t];
  };
  const count=Math.max(36,Math.ceil(b.total/9));
  for(let i=0;i<=count;i++){
    const f=i/count;
    if(length(at(stroke,a,f),at(guide,b,f))>tolerance)return false;
  }
  return true;
}
