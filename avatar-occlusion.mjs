import * as T from 'three';

// World meshes are static, so their broad-phase bounds only need computing once.
export function createAvatarOcclusion(world){
 world.updateWorldMatrix(true,true);
 const pieces=[];
 world.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const bounds=new T.Box3().setFromObject(mesh);
  pieces.push({mesh,bounds,original:mesh.material});
 });
 const fades=new WeakMap(),active=new Set(),hits=[];
 const ray=new T.Raycaster(),direction=new T.Vector3(),point=new T.Vector3();
 const segment=new T.Box3(),ndc=new T.Vector3(),right=new T.Vector3();
 const samples=[[0,.22],[0,.94],[0,1.58],[-.23,1.12],[.23,1.12]];
 let nextCheck=0;
 function faded(material){
  if(!fades.has(material)){
   const copy=material.clone();
   copy.transparent=true;
   copy.opacity=material.opacity*.22;
   copy.alphaTest=material.alphaTest*.22;
   copy.depthWrite=false;
   fades.set(material,copy);
  }
  return fades.get(material);
 }
 return function update(now,camera,avatars){
  if(now<nextCheck)return;
  nextCheck=now+100;
  camera.updateMatrixWorld();
  right.setFromMatrixColumn(camera.matrixWorld,0);
  const blocked=new Set();
  for(const avatar of avatars){
   for(const [offset,height] of samples){
    point.copy(avatar.position).addScaledVector(right,offset);
    point.y+=height;
    ndc.copy(point).project(camera);
    if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1||Math.abs(ndc.z)>1)continue;
    direction.subVectors(point,camera.position);
    ray.far=direction.length()-.03;
    ray.set(camera.position,direction.normalize());
    segment.makeEmpty().expandByPoint(camera.position).expandByPoint(point);
    for(const piece of pieces){
     if(blocked.has(piece)||!segment.intersectsBox(piece.bounds)||!ray.ray.intersectsBox(piece.bounds))continue;
     hits.length=0;
     piece.mesh.raycast(ray,hits);
     if(hits.length)blocked.add(piece);
    }
   }
  }
  for(const piece of active)if(!blocked.has(piece)){
   piece.mesh.material=piece.original;
   active.delete(piece);
  }
  for(const piece of blocked)if(!active.has(piece)){
   piece.mesh.material=Array.isArray(piece.original)?piece.original.map(faded):faded(piece.original);
   active.add(piece);
  }
 };
}
