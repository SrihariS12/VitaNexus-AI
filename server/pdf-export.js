const PAGE_WIDTH=595, PAGE_HEIGHT=842;
const textColor='0.045 0.098 0.172';
const teal='0.0 0.47 0.43';
const muted='0.29 0.36 0.44';

function printable(value) {
  return String(value??'').replace(/[\u2013\u2014]/g,'-').replace(/≤/g,'<=').replace(/≥/g,'>=')
    .replace(/₂/g,'2').replace(/[\u00b7\u2022]/g,' / ').replace(/[^\x20-\x7e\n]/g,'?');
}
function literal(value) {
  return printable(value).replace(/[()\\]/g,character=>'\\'+character);
}
function wrap(text,width) {
  return printable(text).split('\n').flatMap(line=>{
    if(!line.trim())return [''];
    const words=line.trim().match(new RegExp('\\S{1,'+width+'}','g'))||[];
    const lines=[];
    let current='';
    for(const word of words){
      if(current&&current.length+1+word.length>width){lines.push(current);current='';}
      current+=(current?' ':'')+word;
    }
    return [...lines,current];
  });
}

export function exportPdf({kind,title,metadata,sections}) {
  const pages=[];
  let content,y;
  const print=(value,x,position,size=10,color=textColor,font='F1')=>{
    content.push(`BT /${font} ${size} Tf ${color} rg 1 0 0 1 ${x} ${position} Tm (${literal(value)}) Tj ET`);
  };
  function startPage() {
    content=['0.045 0.098 0.172 rg 0 730 595 112 re f','0.87 0.96 0.93 rg 44 766 39 39 re f',
      '0.0 0.47 0.43 RG 1.65 w 54 788 m 60 788 l 63 795 l 66 781 l 70 788 l 75 788 l S',
      '0.0 0.47 0.43 RG 1.1 w 55 790 m 50 799 62 802 64 796 c 69 802 78 797 75 790 c 73 785 67 779 64 776 c 60 779 56 783 54 789 c S'];
    pages.push(content);
    print('VitaNexus AI',96,788,18,'1 1 1','F2');
    print('Monitor. Understand. Coordinate.',96,770,9,'0.82 0.94 0.92');
    print(kind.toUpperCase(),44,747,9,'0.67 0.89 0.85','F2');
    print('Synthetic data only. Hackathon prototype. Not intended for clinical use.',44,39,8,muted);
    print(String(pages.length),543,39,8,muted);
    y=700;
  }
  function line(value,size=10,color=textColor,font='F1',width=81){
    for(const segment of wrap(value,width)){
      if(y<63)startPage();
      print(segment,44,y,size,color,font);
      y-=size+5;
    }
  }
  startPage();
  line(title,20,textColor,'F2',42);
  metadata.forEach(item=>line(item,9,muted));
  for(const {heading,lines} of sections){
    y-=13;
    if(y<105)startPage();
    line(heading,13,teal,'F2');
    lines.forEach(item=>line(item));
  }
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>5+i*2+' 0 R').join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  ];
  pages.forEach((commands,i)=>{
    const contents=commands.join('\n')+'\n';
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Contents ${6+i*2} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`);
    objects.push('<< /Length '+Buffer.byteLength(contents)+' >>\nstream\n'+contents+'endstream');
  });
  let pdf='%PDF-1.4\n';
  const offsets=[0];
  objects.forEach((value,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=`${i+1} 0 obj\n${value}\nendobj\n`;});
  const xref=Buffer.byteLength(pdf);
  pdf+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset=>{pdf+=String(offset).padStart(10,'0')+' 00000 n \n';});
  pdf+=`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

function reference(row){
  if(row.status==='unknown')return 'Needs review';
  if(row.low===null)return '<= '+row.high;
  if(row.high===null)return '>= '+row.low;
  return row.low+' - '+row.high;
}

export async function reportPdf(db,report,explain) {
  const patient=db.prepare('SELECT id,name FROM patients WHERE id=?').get(report.patientId);
  const rows=db.prepare('SELECT * FROM results WHERE reportId=? ORDER BY id').all(report.id);
  const explanation=await explain(rows,'en',{apiKey:''});
  const previous=db.prepare(`SELECT r.title,r.createdAt,x.name,x.value,x.unit FROM results x JOIN reports r ON r.id=x.reportId
    WHERE r.patientId=? AND r.id!=? AND r.status='reviewed' AND r.createdAt<? AND x.value IS NOT NULL
    AND x.uncertain=0 ORDER BY r.createdAt DESC LIMIT 150`).all(patient.id,report.id,report.createdAt);
  const comparable=rows.flatMap(row=>{
    if(row.uncertain||row.value===null||!row.unit)return [];
    const match=previous.find(item=>item.name.toLowerCase()===row.name.toLowerCase()&&item.unit===row.unit);
    return match?[row.name+' : '+match.value+' to '+row.value+' '+row.unit+' ('+match.title+', '+match.createdAt.slice(0,10)+')']:[];
  });
  return exportPdf({kind:'Reviewed report summary',title:report.title,
    metadata:['Synthetic patient: '+patient.name+' ('+patient.id+')','Source: '+report.fileName,
      'Report date: '+(report.reportedOn||'Unverified')+' / Uploaded: '+report.createdAt.slice(0,10),'Reviewed: '+report.reviewedAt.slice(0,10)],
    sections:[{heading:'Extracted results',lines:rows.map(row=>row.name+' : '+(row.value??'Unknown')+' '+row.unit+
      ' / Interval: '+reference(row)+' / '+row.status.toUpperCase()+(row.page?' / Source page '+row.page:''))},
      {heading:'Plain-language summary (rule-based)',lines:[explanation.text]},
      {heading:'Comparable historical findings',lines:comparable.length?comparable:['No prior reviewed measurement with a matching test and unit.']}]});
}
