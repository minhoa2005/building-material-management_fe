import { expect,it } from 'vitest';
import { layoutProblem } from './validation';
it('detects crossings and doors invalidated by a wall edit',()=>{
  const layout={points:[{x:0,y:0},{x:10,y:0},{x:10,y:8},{x:0,y:8}],height:4,doors:[]};
  expect(layoutProblem(layout)).toBe('');
  expect(layoutProblem({...layout,points:[{x:0,y:0},{x:10,y:8},{x:10,y:0},{x:0,y:8}]})).toContain('cắt nhau');
  expect(layoutProblem({...layout,doors:[{edge:0,offset:9,width:2,height:3}]})).toContain('Cửa 1');
});
