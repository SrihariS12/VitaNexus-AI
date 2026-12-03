import React from 'react';
import { useEffect,useId,useRef,useState } from 'react';
import { reducedMotion } from './preferences.js';
import { clock,date,shortDate,Empty } from './shared.jsx';
import { useT } from './i18n.js';
import { gsap, useGSAP } from './gsap.js';

const vitalKeys = {
  hr: ['Heart rate','bpm',45,135],
  spo2: ['Oxygen saturation','%',75,100],
  temp: ['Temperature','°C',34,41],
};

export function TrendChart({rows=[],legend,unit,min:baselineMin,max:baselineMax,dateLabels=false,live=false,labels,metric,thresholds=[]}) {
  const t=useT();
  const gradient=useId();
  const scope=useRef(null);
  const drew=useRef(false);
  const [hover,setHover]=useState(null);
  const [expanded,setExpanded]=useState(false);
  const series=useRef(null);
  const previous=useRef(null);
  const latest=rows.at(-1)?.at;
  const visibleSeconds=Math.max(12,(Date.parse(latest)-Date.parse(rows[0]?.at))/1000);
  useEffect(()=>{
    const delta=(Date.parse(latest)-Date.parse(previous.current))/1000;
    previous.current=latest;
    if(!live||!series.current||reducedMotion()||!(delta>0))return;
    const width=series.current.ownerSVGElement.clientWidth;
    const advance=Math.min(48,Math.max(6,delta/visibleSeconds*width*.9));
    const animation=series.current.animate([{transform:'translateX('+advance+'px)'},{transform:'translateX(0)'}],{duration:480,easing:'cubic-bezier(.22,.61,.36,1)'});
    return ()=>animation.cancel();
  },[latest,live,visibleSeconds]);

  // Draw the trend once when the chart first has data. Live updates move the
  // existing series instead of replaying the entrance.
  useGSAP(()=>{
    if(!rows.length||drew.current||reducedMotion())return;
    const root=scope.current;
    if(!root)return;
    const line=root.querySelector('.chart-line');
    const area=root.querySelector('.chart-area');
    if(line){
      let length=0;
      try{length=line.getTotalLength();}catch{length=0;}
      if(length>0)gsap.fromTo(line,{strokeDasharray:length,strokeDashoffset:length},{
        strokeDashoffset:0,duration:.9,ease:'power2.out',
        onComplete:()=>gsap.set(line,{clearProps:'strokeDasharray,strokeDashoffset'}),
      });
    }
    if(area)gsap.from(area,{opacity:0,duration:.7,delay:.12});
    const latestPoint=root.querySelector('.chart-latest');
    if(latestPoint)gsap.from(latestPoint,{scale:0,opacity:0,transformOrigin:'center',duration:.45,delay:.6});
    drew.current=true;
  },{scope,dependencies:[rows.length,metric]});

  if(!rows.length) return <Empty>{t('No readings available for this selection.')}</Empty>;
  const numeric=rows.map(row=>row.value);
  const min=Math.min(baselineMin??Infinity,...numeric);
  const max=Math.max(baselineMax??-Infinity,...numeric);
  const padding=(max-min)*.08||1;
  const range=[min-padding,max+padding];
  const w=660,h=205,left=48,right=20,top=16,bottom=36;
  const initialTime=Date.parse(rows[0].at);
  const firstTime=live?Math.min(initialTime,Date.parse(latest)-12000):initialTime;
  const duration=Date.parse(rows.at(-1).at)-firstTime;
  const x=(fraction)=>left+(w-left-right)*fraction;
  const rowPosition=(row,index)=>duration?(Date.parse(row.at)-firstTime)/duration:rows.length===1?.5:index/(rows.length-1);
  const axisTicks=duration?[0,.5,1]:[.5];
  const gridTicks=[0,.25,.5,.75,1];
  const y=(value)=>top+(h-top-bottom)*(1-(value-range[0])/(range[1]-range[0]));
  const points=rows.map((row,index)=>[x(rowPosition(row,index)),y(row.value)]);
  const line=points.map(p=>p.join(',')).join(' ');
  const selectedIndex=hover!==null&&hover<rows.length?hover:rows.length-1;
  const selected=rows[selectedIndex];
  const summary=legend+' · '+selected.value+' '+unit+' · '+date(selected.at);
  const latestPoint=points.at(-1);
  const hoverPoint=hover!==null?points[hover]:null;
  const tooltipX=hoverPoint?Math.min(w-right-38,Math.max(left+38,hoverPoint[0])):0;
  return <div className="trend" data-metric={metric} ref={scope}><p className="chart-summary"><strong>{selected.value} {unit}</strong><span>{date(selected.at)}{selected.source&&' · '+t(selected.source)}</span></p>
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={summary} className="trend-svg" onPointerLeave={()=>setHover(null)}>
      <defs><linearGradient id={gradient} x2="0%" y2="100%"><stop offset="0%" stopColor="var(--role-accent,var(--brand-teal))" stopOpacity=".2"/><stop offset="100%" stopColor="var(--role-accent,var(--brand-teal))" stopOpacity=".012"/></linearGradient></defs>
      <text className="chart-unit" x={w-right} y={top-4} textAnchor="end">{unit}</text>
      {gridTicks.map(fraction=><line key={'v'+fraction} x1={x(fraction)} x2={x(fraction)} y1={top} y2={h-bottom} className={'chart-grid'+(fraction===0||fraction===1?'':' chart-grid--minor')}/>)}
      {[0,1,2,3,4].map(n=>{const value=range[0]+(range[1]-range[0])*n/4;return <g key={n}><line x1={left} x2={w-right} y1={y(value)} y2={y(value)} className="chart-grid"/><text x={left-10} y={y(value)+4} textAnchor="end">{Number(value.toFixed(unit==='°C'?1:0))}</text></g>;})}
      {thresholds.filter(Number.isFinite).filter(value=>value>range[0]&&value<range[1]).map((value,index)=><line key={'threshold'+index} x1={left} x2={w-right} y1={y(value)} y2={y(value)} className="chart-threshold"/>)}
      <defs><clipPath id={gradient+'plot'}><rect x={left-3} y={top-5} width={w-left-right+8} height={h-bottom-top+9}/></clipPath></defs>
      <g clipPath={`url(#${gradient}plot)`}><g ref={series}><polygon className="chart-area" points={`${points[0][0]},${h-bottom} ${line} ${points.at(-1)[0]},${h-bottom}`} fill={`url(#${gradient})`}/>
      <polyline points={line} className="chart-line"/>
      {points.map(([px,py],index)=><circle key={index} cx={px} cy={py} r={11} className="chart-hit" onPointerEnter={()=>setHover(index)}/>)}
      {latestPoint&&<g className="chart-latest"><circle cx={latestPoint[0]} cy={latestPoint[1]} r="8" className="chart-latest-ring"/><circle cx={latestPoint[0]} cy={latestPoint[1]} r="3.6" className="chart-point chart-point--latest"/></g>}
      {hoverPoint&&hover!==rows.length-1&&<circle cx={hoverPoint[0]} cy={hoverPoint[1]} r="4.5" className="chart-point"/>}
      </g></g>
      {hoverPoint&&<g className="chart-tooltip" transform={`translate(${tooltipX},${Math.max(top+24,hoverPoint[1]-30)})`}><rect x="-38" y="-20" width="76" height="23" rx="5"/><text x="0" y="-4" textAnchor="middle">{rows[hover].value} {unit}</text></g>}
      {axisTicks.map(fraction=><text key={fraction} x={x(fraction)} y={h-10} textAnchor={fraction===0?'start':fraction===1?'end':'middle'}>
        {live?new Date(firstTime+duration*fraction).toLocaleTimeString(document.documentElement.lang==='kn'?'kn-IN':undefined,{hour12:false}):(dateLabels?shortDate:clock)(firstTime+duration*fraction)}</text>)}
    </svg>
    {thresholds.filter(Number.isFinite).length>0&&<p className="chart-scale-note">{t('Dashed lines mark the configured demonstration thresholds; they are not a diagnosis.')}</p>}
    <details className="chart-data" onToggle={event=>setExpanded(event.currentTarget.open)}><summary>{labels?.chartData||t('View measurement data')}</summary>{expanded&&<ol>{rows.slice().reverse().map((r,i)=><li key={i}>{date(r.at)} · {r.value} {unit}{r.source&&' · '+t(r.source)}</li>)}</ol>}</details>
  </div>;
}

export function VitalChart({readings,live=false,labels,rules}) {
  const t=useT();
  const [metric,setMetric]=useState('hr');
  const [legendKey,unit,min,max]=vitalKeys[metric];
  const recent=readings.slice(0,live?90:45);
  const cutoff=Date.parse(recent[0]?.recordedAt)-89000;
  const rows=(live?recent.filter(v=>Date.parse(v.recordedAt)>=cutoff):recent).reverse().map(v=>({value:v[metric],at:v.recordedAt,source:v.source}));
  const legend=labels?.[metric]||t(legendKey);
  const thresholds=!rules?[]:metric==='hr'?[rules.hrLow,rules.hrHigh]:metric==='spo2'?[rules.spo2Low]:[rules.tempHigh];
  return <><div className="segment" aria-label={t('Vital metric')}>{Object.entries(vitalKeys).map(([value,[label]])=><button key={value} type="button"
    aria-pressed={value===metric} onClick={()=>setMetric(value)}>{value==='spo2'?'SpO₂':labels?.[value]||t(label)}</button>)}</div>
    <TrendChart key={metric} metric={metric} rows={rows} legend={legend} unit={unit} min={min} max={max} live={live} labels={labels} thresholds={thresholds}/></>;
}
