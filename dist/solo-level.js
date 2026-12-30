import {Room} from './room.js'
import {ScanUI} from './scan.js'
import {enterPeek} from './haunt.js'
import {wrap} from './hunt.js'

// Keep the play area in the local survey coordinate frame. No camera frames
// or room geometry are saved between hunts.
export function lockLevel(g,anchor){
 const dx=anchor.x-g.viewer.x,dy=anchor.y-g.viewer.y
 const rel=wrap(Math.atan2(dx,dy)*180/Math.PI-g.heading)
 g.level={x:anchor.x,y:anchor.y,z:anchor.altitude}
 g.anchor=null;g.direction='';g.behind=false;g.destination=null
 g.shot=null;g.lock=false;g.charge=0;g.traces=2;g.required=0
 g.run.equip()
 enterPeek(g,{spot:g.level,kind:'level',entry:'first',rel,side:rel<=0?1:-1,visible:0,elapsed:0})
 g.anchor.z=g.level.z
}
export class LevelScan{
 constructor(){
  this.room=new Room()
  this.ui=new ScanUI()
  this.ui.show()
 }
 frame(g,map,dt,done){
  const info=this.room.observe(dt,{map,heading:g.heading,pitch:g.viewPitch??0,
   tracking:Number.isFinite(g.viewPitch),steps:g.steps,xr:false,focal:g.viewFocal})
  map.levelScan=true;map.levelTracking=!!info.tracking;map.levelSweep=this.room.sweep;map.levelCandidate=this.room.candidate
  this.ui.update({...info,steps:g.steps-this.room.baseSteps,points:map.points.length,walls:map.walls.length,
   onPlace:()=>{
    if(!this.room.place())return
    lockLevel(g,this.room.anchor)
    map.levelAnchor=this.room.anchor;map.levelCandidate=null
    this.close();done()
   }})
 }
 close(){this.ui.close()}
}
