import {startReact} from './react-runtime.js';
import guest from './react-guest.js?raw';
import react from '../node_modules/react/cjs/react.production.js?raw';
import jsx from '../node_modules/react/cjs/react-jsx-runtime.production.js?raw';
import scheduler from '../node_modules/scheduler/cjs/scheduler.production.js?raw';
import reconciler from '../node_modules/react-reconciler/cjs/react-reconciler.production.js?raw';
import license from '../node_modules/react/LICENSE?raw';

import day from '../node_modules/dayjs/dayjs.min.js?raw';
import dayLicense from '../node_modules/dayjs/LICENSE?raw';

const packages={dayjs:dayLicense.split('\n').map(line=>'// '+line).join('\n')+'\n'+day,
  react:license.split('\n').map(line=>'// '+line).join('\n')+'\n'+react,
  'react/jsx-runtime':jsx,scheduler,'react-reconciler':reconciler};
let session;
self.onmessage=async({data})=>{
  try{
    if(!session)session=await startReact(data.source,packages,guest);
    self.postMessage({frame:session.frame(data.action)});
  }catch(error){
    self.postMessage({error:String(error.message||'Cannot render project').slice(0,220)});
    self.close();
  }
};
