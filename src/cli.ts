#!/usr/bin/env node
/** Portable local CLI. No MCP transport or persistent service. */
import { readFile } from 'fs/promises';

const metadata = require('../package.json') as { name:string; version:string };
function help() {
  console.log(`GeoGebra Studio ${metadata.version} — local geometry Skill
Usage:
  geogebra-studio generate --input SPEC.json --workspace ABS_DIR [--output FILE.html] [--verify]
  geogebra-studio preview --input FILE.html --workspace ABS_DIR
  geogebra-studio export --input CONSTRUCTION.xml --format tsqx|asymptote --workspace ABS_DIR --output FILE
  geogebra-studio export --input NATIVE.pgf --format tikz --workspace ABS_DIR --output FILE.tex
  geogebra-studio doctor
  geogebra-studio browser install                 Optional browser-based verification
  geogebra-studio install [--local]              Optional Codex plugin installation
--verify and browser install need the npm package or a built checkout (Puppeteer);
install --local needs a built checkout. A copied Skill supports generate, preview, export and doctor.
preview serves only the selected HTML on loopback; keep it running while the browser is open.
The generated HTML uses official GeoGebra assets and requires internet access.`);
}
function requireBrowserStack(){
  const missing=['puppeteer-core','@puppeteer/browsers'].filter(name=>{try{require.resolve(name);return false;}catch{return true;}});
  if(missing.length)throw Error('Browser verification needs '+missing.join(', ')+', which a copied Skill does not bundle. Run it from the npm package (npx @lydt/geogebra-studio browser install) or a built checkout after npm install; generate without --verify works without them.');
}
function flags(args:string[],allowed:string[]) {
  const options: Record<string,string>={};
  for(let i=0;i<args.length;i++){
    const arg=args[i]!;
    if(!allowed.includes(arg)||!args[i+1]||args[i+1]!.startsWith('--')||options[arg])throw Error('Invalid or duplicate option: '+arg);
    options[arg]=args[++i]!;
  }
  return options;
}
async function main(){
  const [command,...args]=process.argv.slice(2);
  if(!command||command==='--help'||command==='-h'){help();return;}
  if(command==='--version'||command==='-v'){console.log(metadata.version);return;}
  if(command==='generate'){
    const verify=args.includes('--verify');
    const options=flags(args.filter(x=>x!=='--verify'),['--input','--workspace','--output']);
    if(!options['--input']||!options['--workspace'])throw Error('generate requires --input and --workspace');
    const {resolveWorkspaceFile}=await import('./export/workspace');
    const {validateViewerSpec,generateViewer}=await import('./studio/generate');
    const input=await resolveWorkspaceFile(options['--input'],options['--workspace']);
    const spec=validateViewerSpec(JSON.parse(await readFile(input,'utf8')));
    if(options['--output'])spec.filename=options['--output'];
    validateViewerSpec(spec);
    if(verify){
      requireBrowserStack();
      const {inWorkspace}=await import('./export/workspace');
      const {buildArtifact}=await import('./studio/artifact');
      const result=await inWorkspace(options['--workspace'],()=>buildArtifact(spec));
      const {html:unusedHtml,constructionXml:unusedXml,...summary}=result.structuredContent;
      void unusedHtml;void unusedXml;
      console.log(JSON.stringify(summary));
    }else console.log(JSON.stringify(await generateViewer(spec,options['--workspace'])));
    return;
  }
  if(command==='preview'){
    const options=flags(args,['--input','--workspace']);
    if(!options['--input']||!options['--workspace'])throw Error('preview requires --input and --workspace');
    const {previewViewer}=await import('./studio/preview');
    const {server,filename,url}=await previewViewer(options['--input'],options['--workspace']);
    for(const signal of ['SIGINT','SIGTERM'] as const)process.once(signal,()=>server.close());
    console.log(JSON.stringify({success:true,filename,url,requiresNetwork:true,engineVerified:false,renderVerified:false,
      note:'Put this loopback URL first in the reply as Open interactive preview, open it in the client browser sidebar or tab (not a static file preview), keep this process running, and verify geogebraStudio.status and the drawing. Attach the HTML as a separate download. Viewing needs the official GeoGebra engine online. If access is rejected, report the restriction; do not change transports to evade it.'}));
    return;
  }
  if(command==='export'){
    const o=flags(args,['--input','--format','--workspace','--output']);
    if(!o['--input']||!o['--format']||!o['--workspace']||!o['--output'])throw Error('export requires --input, --format, --workspace and --output');
    const format=o['--format'];if(!['tsqx','asymptote','tikz'].includes(format))throw Error('Unsupported format '+format);
    const {inWorkspace,resolveWorkspaceFile}=await import('./export/workspace');
    const input=await resolveWorkspaceFile(o['--input'],o['--workspace']);
    const source=await readFile(input,'utf8');
    let code:string,meta:Record<string,unknown>={};
    if(format==='tikz'){
      if(/<geogebra[\s>]/.test(source))throw Error('For accurate TikZ use the viewer native PGF download; XML is for semantic TSQX/Asymptote export.');
      const {cleanWithGikz}=await import('./export/gikz');
      code=await cleanWithGikz(source,{standalone:true});
    }else{
      const {sceneFromXML,exportSource}=await import('./export/semantic');
      const result=exportSource(sceneFromXML(source),format as 'tsqx'|'asymptote',true,true);
      const {code:resultCode,...rest}=result;
      code=resultCode;meta=rest;
    }
    const {saveText}=await import('./export/files');
    const filename=await inWorkspace(o['--workspace'],()=>saveText(o['--output'],code));
    console.log(JSON.stringify({success:true,format,filename,bytes:Buffer.byteLength(code),...meta}));
    return;
  }
  if(command==='doctor'||command==='browser'){
    if(command==='doctor'&&args.length)throw Error('doctor takes no arguments');
    if(command==='browser'&&(args.length!==1||args[0]!=='install'))throw Error('Usage: browser install');
    if(command==='browser')requireBrowserStack();
    const {cleanWithGikz}=await import('./export/gikz');
    await cleanWithGikz(String.raw`\begin{tikzpicture}\end{tikzpicture}`);
    const {constructionHtml}=await import('./export/html');
    constructionHtml({commands:['A=(0,0)']});
    if(command==='browser'){
      const {prepareBrowser}=await import('./studio/browser');
      console.log(JSON.stringify({success:true,executablePath:await prepareBrowser(true)}));
    }else console.log(JSON.stringify({success:true,version:metadata.version,chromeRequired:false,mcpRequired:false}));
    return;
  }
  if(command==='install'){
    if(args.some(a=>a!=='--local'))throw Error('Usage: install [--local]');
    const {installPlugin}=await import('./studio/install');await installPlugin(args.includes('--local'));return;
  }
  throw Error('Unknown command: '+command+'. Use --help.');
}
main().catch(e=>{console.error(e instanceof Error?e.message:String(e));process.exitCode=1;});
