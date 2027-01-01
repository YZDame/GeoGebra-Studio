import { sceneFromXML,exportSource } from '../../src/export/semantic';
const point=(name:string,x:number,y:number)=>`<element label="${name}" type="point"><coords x="${x}" y="${y}" z="1"/><show object="true" label="true"/></element>`;
const xml=`<geogebra><construction>${point('A',0,0)}${point('B',4,0)}<command name="Midpoint"><input a0="A" a1="B"/><output a0="M"/></command>${point('M',2,0)}</construction></geogebra>`;
describe('semantic export boundaries',()=>{
  it('retains original relations and coordinates together',()=>{
    const scene=sceneFromXML(xml);
    expect(scene.xml).toBe(xml);
    expect(scene.objects.find(o=>o.name==='M')).toMatchObject({coordinates:[2,0],command:{name:'Midpoint',inputs:['A','B']}});
    for(const format of ['tikz','asymptote','tsqx'] as const) expect(exportSource(scene,format).complete).toBe(true);
  });
  it('refuses silent freezing, but offers an explicit partial draft',()=>{
    const scene=sceneFromXML(xml.replace('Midpoint','Intersect'));
    expect(()=>exportSource(scene,'tikz')).toThrow('requires review');
    expect(exportSource(scene,'tikz',false)).toMatchObject({complete:false,coordinateFallbacks:['M'],semantics:'partial'});
  });
  it('exports polygon side segments that share the Polygon command',()=>{
    const polygonXml=`<geogebra><construction>${point('A',0,0)}${point('B',4,0)}${point('C',1,3)}`
      +`<command name="Polygon"><input a0="A" a1="B" a2="C"/><output a0="poly1" a1="a" a2="b" a3="c"/></command>`
      +`<element type="polygon" label="poly1"><show object="true" label="false"/></element>`
      +`<element type="segment" label="a"><show object="true" label="false"/></element>`
      +`<element type="segment" label="b"><show object="true" label="false"/></element>`
      +`<element type="segment" label="c"><show object="true" label="false"/></element>`
      +`</construction></geogebra>`;
    const scene=sceneFromXML(polygonXml);
    for(const format of ['tikz','asymptote','tsqx'] as const){
      const result=exportSource(scene,format);
      expect(result.complete).toBe(true);
      expect(result.unsupportedObjects).toEqual([]);
    }
    const asymptote=exportSource(scene,'asymptote').code;
    expect(asymptote).toContain('draw(g0--g1');
    expect(asymptote).toContain('draw(g1--g2');
    expect(asymptote).toContain('draw(g2--g0');
  });
  it('rejects malformed XML and declarations before parsing',()=>{
    expect(()=>sceneFromXML('<geogebra>')).toThrow('Malformed');
    expect(()=>sceneFromXML('<!DOCTYPE x><geogebra/>')).toThrow('forbidden');
  });
});
