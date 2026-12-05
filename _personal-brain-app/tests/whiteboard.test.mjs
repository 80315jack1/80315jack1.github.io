import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyBoard,validateBoard,serializeBoard,makeNote,removeNote} from '../src/board-model.mjs';

test('embedded images survive JSON backups and deletion preserves old text',()=>{
 const b=fixture();b.nodes.push({id:'picture',type:'boardImage',position:{x:80,y:40},style:{width:320,height:180},data:{createdBy:'USER',src:'data:image/png;base64,aGVsbG8=',alt:'測試圖片'}});
 const restored=validateBoard(JSON.parse(JSON.stringify(serializeBoard(b))));
 assert.equal(restored.nodes.at(-1).data.src,b.nodes.at(-1).data.src);
 assert.equal(restored.nodes.at(-1).style.width,320);
 const removed=removeNote(restored,'picture');assert.equal(removed.nodes.length,3);assert.equal(removed.nodes[0].data.text,'原本的文字');
 for(const src of ['https://example.com/image.png','data:image/svg+xml;base64,aGVsbG8=','javascript:alert(1)']){
  const bad=structuredClone(b);bad.nodes.at(-1).data.src=src;assert.throws(()=>validateBoard(bad));
 }
});

function fixture(){const board=emptyBoard();board.nodes=[makeNote('old','EVENT','原本的文字',{x:10,y:20}),{id:'stroke',type:'drawing',position:{x:30,y:50},data:{createdBy:'USER',kind:'PEN',points:[{x:0,y:0},{x:5,y:9},{x:10,y:6}],color:'#b5d8c1',strokeWidth:2,width:210,height:209}},{id:'curve',type:'drawing',position:{x:0,y:0},data:{createdBy:'USER',kind:'LINE',points:[{x:100,y:100},{x:400,y:200}],bend:-135,arrow:true,color:'#e5c582',strokeWidth:4,width:500,height:300}}];board.edges=[{id:'connection',source:'old',target:'curve',label:'自己連的線',data:{createdBy:'USER',bend:75,arrow:false}}];return board;}
test('old notes and new pen/curves retain geometry, arrows and viewport across JSON backup',()=>{const board=fixture();board.viewport={x:-150,y:200,zoom:.7};const before=structuredClone(board);assert.deepEqual(validateBoard(JSON.parse(JSON.stringify(serializeBoard(board)))),JSON.parse(JSON.stringify(board)));assert.deepEqual(board,before);});
test('runtime controls and transient selection are excluded from saved data',()=>{const board=fixture();board.nodes[1].selected=true;board.nodes[1].data.onPoint=()=>{};board.edges[0].data.onBend=()=>{};const saved=serializeBoard(board);assert.equal('selected' in saved.nodes[1],false);assert.equal('onPoint' in saved.nodes[1].data,false);assert.equal('onBend' in saved.edges[0].data,false);});
test('removing a drawing removes only its attached connections; original note is preserved',()=>{const b=fixture();const next=removeNote(b,'curve');assert.equal(next.edges.length,0);assert.equal(next.nodes[0].data.text,'原本的文字');assert.equal(next.nodes[1].id,'stroke');assert.equal(b.nodes.length,3);});
test('malformed or unbounded drawing payloads and nonfinite curvature are rejected',()=>{for(const mutate of [b=>b.nodes[1].data.points[0].x=NaN,b=>b.nodes[1].data.points=[],b=>b.nodes[1].data.strokeWidth=-1,b=>b.nodes[1].data.color='url(remote)',b=>b.nodes[2].data.bend=Infinity,b=>b.edges[0].data.bend=Infinity,b=>b.nodes[1].data.points=Array(20001).fill({x:1,y:1})]){const board=fixture();mutate(board);assert.throws(()=>validateBoard(board));}});
