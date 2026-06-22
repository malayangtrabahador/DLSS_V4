// geo.js – Shared geodetic functions (used by spans, angles, sketch, export)

function haversineM(lat1,lon1,lat2,lon2) {
  const R=6371000, φ1=lat1*Math.PI/180, φ2=lat2*Math.PI/180;
  const Δφ=(lat2-lat1)*Math.PI/180, Δλ=(lon2-lon1)*Math.PI/180;
  const a=Math.sin(Δφ/2)**2+Math.cos(φ1)*Math.cos(φ2)*Math.sin(Δλ/2)**2;
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}

function computeBearing(lat1,lon1,lat2,lon2) {
  const φ1=lat1*Math.PI/180, φ2=lat2*Math.PI/180, Δλ=(lon2-lon1)*Math.PI/180;
  const y=Math.sin(Δλ)*Math.cos(φ2);
  const x=Math.cos(φ1)*Math.sin(φ2)-Math.sin(φ1)*Math.cos(φ2)*Math.cos(Δλ);
  return(Math.atan2(y,x)*180/Math.PI+360)%360;
}

function bearingToCompass(b) {
  if(b===null||b===undefined) return '—';
  const d=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  return d[Math.round(b/22.5)%16];
}

function computeDeflection(bearing1, bearing2) {
  let diff = bearing2 - bearing1;
  while(diff>180)  diff-=360;
  while(diff<-180) diff+=360;
  return Math.abs(diff);
}

function guyBisectorBearing(inBearing, outBearing) {
  // Force resultant is opposite to the bisector of the two conductor directions
  // Guy goes OPPOSITE the resultant → into the angle opening
  const backB = (inBearing+180)%360;
  let bisector = (backB+outBearing)/2;
  if(Math.abs(backB-outBearing)>180) bisector=(bisector+180)%360;
  // Validate: guy must be OUTSIDE the line angle (not inside the bend)
  // The resultant force pulls toward the inside of the bend
  // Guy wire resists this → placed on the OUTSIDE (opposite the bend)
  return (bisector+360)%360;
}

// Guy rules – LEYECO IV / REA Bulletin 50-3
const GUY_RULES = [
  { min:  0, max:  5, guy:'None',      label:'Tangent',     badge:'badge-teal',  color:'var(--teal-600)',  desc:'No guying required' },
  { min:  5, max: 20, guy:'None',      label:'Light Angle', badge:'badge-teal',  color:'var(--teal-600)',  desc:'No guying required (monitor)' },
  { min: 20, max: 30, guy:'Single',    label:'Angle',       badge:'badge-amber', color:'var(--amber-600)', desc:'1 down-guy + anchor, bisector direction' },
  { min: 30, max: 60, guy:'Double',    label:'Heavy Angle', badge:'badge-amber', color:'var(--amber-600)', desc:'2 down-guys + anchor, bisector direction' },
  { min: 60, max:180, guy:'Dead-end',  label:'Dead-end',    badge:'badge-red',   color:'var(--red-600)',   desc:'Full dead-end construction required' },
];

function getGuyRule(angle) {
  return GUY_RULES.find(r=>angle>=r.min&&angle<r.max)||GUY_RULES[GUY_RULES.length-1];
}

// Core analysis – returns rich per-pole and span data for a sorted pole array
function analyseRoute(poles) {
  poles = [...poles].sort((a,b)=>(a.sequence||0)-(b.sequence||0));
  const spans=[], poleData=[];

  for(let i=0;i<poles.length;i++){
    const p=poles[i];
    let inB=null, outB=null;
    if(i>0){
      const prev=poles[i-1];
      inB=computeBearing(prev.latitude,prev.longitude,p.latitude,p.longitude);
      spans.push({
        from:prev.poleNo, to:p.poleNo,
        fromIdx:i-1, toIdx:i,
        dist:haversineM(prev.latitude,prev.longitude,p.latitude,p.longitude),
        bearing:inB
      });
    }
    if(i<poles.length-1){
      const next=poles[i+1];
      outB=computeBearing(p.latitude,p.longitude,next.latitude,next.longitude);
    }
    const isEnd=(i===0||i===poles.length-1);
    let deflection=0, autoBearing=null, rule=GUY_RULES[0];
    if(inB!==null&&outB!==null){
      deflection=computeDeflection(inB,outB);
      rule=getGuyRule(deflection);
      if(rule.guy!=='None') autoBearing=guyBisectorBearing(inB,outB);
    }
    poleData.push({ pole:p, index:i, inB, outB, deflection, rule, autoBearing, isEnd,
      needsGuy: rule.guy!=='None'||isEnd });
  }

  let total=0, longest=0, longestIdx=-1, sumCubed=0;
  spans.forEach((s,i)=>{
    total+=s.dist;
    if(s.dist>longest){longest=s.dist;longestIdx=i;}
    sumCubed+=Math.pow(s.dist,3);
  });
  const avg=spans.length?total/spans.length:0;
  const ruling=spans.length?Math.sqrt(sumCubed/total):0;
  return { poles, spans, poleData, total, avg, longest, longestIdx, ruling };
}
