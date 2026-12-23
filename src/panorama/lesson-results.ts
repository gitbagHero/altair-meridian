type Field = "seen" | "missed" | "blocked" | "unknown";
type Attempt = {
  map: boolean;
  switched: boolean;
  correct: boolean;
  elapsed: number;
  hints: number;
  field?: Field;
};

export function lessonResults() {
  // One course under fixed observing conditions. Switching courses discards the session.
  const attempts: Attempt[] = [];
  function summary(map:boolean) {
    const subset = attempts.filter(a=>!a.switched && a.map===map);
    const hits = subset.filter(a=>a.correct);
    const time = hits.length ? (hits.reduce((sum,a)=>sum+a.elapsed,0)/hits.length/1000).toFixed(1)+" 秒" : "—";
    const hints = subset.reduce((sum,a)=>sum+a.hints,0);
    return {count:subset.length,time,hints,errors:subset.length-hits.length};
  }
  function field(value:Field) {
    const last = attempts.at(-1);
    if (last) last.field = value;
  }
  function reports(value:Field) {
    return attempts.filter(a=>a.field===value).length;
  }
  return { record:(attempt:Attempt)=>attempts.push(attempt), summary, field, reports };
}
