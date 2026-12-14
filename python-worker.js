/* Pinned browser-only Python. No server execution or application credentials. */
let runtime;
const BASE='https://cdn.jsdelivr.net/pyodide/v0.28.2/full/';
self.onmessage=async({data})=>{
 const send=(type,extra={})=>self.postMessage({id:data.id,type,...extra});
 let namespace;
 try{
  if(!runtime){
   send('status',{text:'首次載入 Python 執行環境…'});
   importScripts(BASE+'pyodide.js');
   runtime=await loadPyodide({indexURL:BASE,stdout:()=>{},stderr:()=>{}});
   runtime.FS.mkdirTree('/practice');runtime.FS.chdir('/practice');
   runtime.runPython('import os\nos.environ["MPLBACKEND"] = "Agg"');
  }
  let bytes=0;
  const write=(text)=>{if(bytes<50000){send('output',{text:String(text).slice(0,50000-bytes)+'\n'});bytes+=String(text).length+1;}};
  runtime.setStdout({batched:write});runtime.setStderr({batched:write});
  const inputs=(data.stdin||'').split('\n');let read=0;
  runtime.setStdin({stdin:()=>read<inputs.length?inputs[read++]:undefined});
  // Each run starts with fresh files, variables and an explicitly provided dataset.
  const clear=(path)=>{for(const name of runtime.FS.readdir(path)){if(name==='.'||name==='..')continue;const p=path+'/'+name;if(runtime.FS.isDir(runtime.FS.stat(p).mode)){clear(p);runtime.FS.rmdir(p);}else runtime.FS.unlink(p);}};
  clear('/practice');runtime.FS.chdir('/practice');
  for(const [name,content] of Object.entries(data.fixtures||{})){
   if(name.startsWith('/')||name.split('/').includes('..'))throw Error('Invalid practice file path');
   const parts=name.split('/');parts.pop();if(parts.length)runtime.FS.mkdirTree('/practice/'+parts.join('/'));
   runtime.FS.writeFile('/practice/'+name,content);
  }
  for(const file of data.files||[])runtime.FS.writeFile('/practice/'+file.name,new Uint8Array(file.bytes));
  send('status',{text:'檢查並載入程式需要的套件…'});
  await runtime.loadPackagesFromImports(data.code,{messageCallback:()=>{},errorCallback:()=>{}});
  if(runtime.loadedPackages.matplotlib){
   runtime.runPython(`import matplotlib
matplotlib.use('Agg', force=True)
import matplotlib.pyplot as _practice_plt
import io as _practice_io, base64 as _practice_b64, json as _practice_json
_practice_plt.close('all')
_practice_images = []
def _practice_capture(*args, **kwargs):
    for number in _practice_plt.get_fignums()[:5]:
        fig = _practice_plt.figure(number)
        buffer = _practice_io.BytesIO()
        fig.savefig(buffer, format='png', dpi=100, bbox_inches='tight')
        if buffer.tell() <= 3000000 and len(_practice_images) < 5:
            _practice_images.append(_practice_b64.b64encode(buffer.getvalue()).decode('ascii'))
        _practice_plt.close(fig)
_practice_plt.show = _practice_capture`);
  }
  namespace=runtime.runPython('dict(__name__="__main__")');
  send('status',{text:'執行中…'});
  const result=await runtime.runPythonAsync(data.code,{globals:namespace,filename:'practice.py'});
  if(result!==undefined&&result!==null){write(String(result));if(typeof result.destroy==='function')result.destroy();}
  if(runtime.loadedPackages.matplotlib){
   const images=JSON.parse(runtime.runPython('_practice_capture()\n_practice_json.dumps(_practice_images)'));
   for(const png of images)send('image',{png});
  }
  send('done');
 }catch(error){send('error',{text:String(error.message||error)});}
 finally{if(namespace)namespace.destroy();}
};
