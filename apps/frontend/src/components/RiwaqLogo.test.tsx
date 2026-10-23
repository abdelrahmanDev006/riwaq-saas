import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import RiwaqLogo from "./RiwaqLogo";

test("uses the outlined wordmark asset instead of the legacy JPEG", () => {
  const html = renderToStaticMarkup(<RiwaqLogo showText inverse />);
  assert.match(html, /riwaq-wordmark-inverse\.svg/);
  assert.match(html, /نظام تشغيل الأكاديميات الذكية/);
  assert.doesNotMatch(html, /logo\.jpg/);
});

test("renders the primary wordmark without a tagline by default", () => {
  const html = renderToStaticMarkup(<RiwaqLogo />);
  assert.match(html, /src="\/brand\/riwaq-wordmark\.svg\?v=/);
  assert.match(html, /alt="رِواق"/);
  assert.doesNotMatch(html, /نظام تشغيل الأكاديميات الذكية/);
});

test("preserves the whole wordmark and explicit dimensions at every size", () => {
  for (const size of ["sm", "md", "lg"] as const) {
    const html = renderToStaticMarkup(<RiwaqLogo size={size} className="brand-placement" />);
    const dimensions = html.match(/width="(\d+)" height="(\d+)"/);
    assert.ok(dimensions, `${size} reserves image dimensions`);
    assert.ok(Number(dimensions[1]) >= 72, `${size} meets the minimum wordmark width`);
    assert.ok(Number(dimensions[1]) > Number(dimensions[2]), `${size} uses a landscape wordmark`);
    assert.match(html, /brand-placement/);
    assert.doesNotMatch(html, /object-cover|overflow-hidden|group-hover:scale/);
  }
});

test("packages the native 48px favicon without upscaled bitmap copies", () => {
  const ico = readFileSync(new URL("../../public/favicon.ico", import.meta.url));
  assert.equal(ico.readUInt16LE(2), 1, "the output is an ICO file");
  assert.equal(ico.readUInt16LE(4), 1, "only the requested native resolution is packaged");
  assert.equal(ico[6], 48);
  assert.equal(ico[7], 48);
});

test("uses opaque white canvases and royal blue ink throughout the icon family", async () => {
  for (const file of ["icon.png", "icon-96.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable-192.png", "icon-maskable-512.png", "logo.png"]) {
    const { data, info } = await sharp(new URL(`../../public/${file}`, import.meta.url).pathname)
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([...data.subarray(0, 4)], [255, 255, 255, 255], `${file} has a white canvas`);
    let bluePixels = 0;
    for (let p = 0; p < data.length; p += 4) {
      assert.equal(data[p + 3], 255, `${file} is opaque`);
      if (data[p] === 37 && data[p + 1] === 99 && data[p + 2] === 235) bluePixels++;
      if (file.includes("maskable") && data[p] < 255) {
        const x = (p / 4) % info.width + 0.5 - info.width / 2;
        const y = Math.floor(p / 4 / info.width) + 0.5 - info.height / 2;
        assert.ok(Math.hypot(x, y) <= info.width * 0.4, `${file} preserves all ink in the maskable safe circle`);
      }
    }
    assert.ok(bluePixels > 0, `${file} retains royal blue wordmark ink`);
  }
  const jpg = await sharp(new URL("../../public/logo.jpg", import.meta.url).pathname).raw().toBuffer();
  assert.deepEqual([...jpg.subarray(0, 3)], [255, 255, 255], "the JPEG logo has a white canvas");
  const ico = readFileSync(new URL("../../public/favicon.ico", import.meta.url));
  const pixelOffset = ico.readUInt32LE(18) + 40;
  assert.deepEqual([...ico.subarray(pixelOffset, pixelOffset + 4)], [255, 255, 255, 255], "the favicon has a white canvas");
});

test("preserves every letter and diacritic of the approved complete wordmark", async () => {
  const reference = await sharp(new URL("../../branding/riwaq-c-approved.png", import.meta.url).pathname).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let left=reference.info.width, top=reference.info.height, right=0, bottom=0;
  const isInk=(data:Buffer,p:number)=>data[p+2]>data[p]+60 && data[p]<160;
  for(let y=0;y<reference.info.height;y++)for(let x=0;x<reference.info.width;x++){
    if(isInk(reference.data,(y*reference.info.width+x)*3)){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  }
  const width=right-left+1,height=bottom-top+1;
  const source=Buffer.alloc(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)source[y*width+x]=isInk(reference.data,((y+top)*reference.info.width+x+left)*3)?255:0;
  for(const [file,ratio] of [["icon-512.png",0.72],["icon-maskable-512.png",0.65]] as const){
    // Render the approved raster at fractional coordinates, avoiding rounded pixel offsets.
    const targetWidth=512*ratio,targetHeight=height/width*targetWidth;
    const sourcePng=await sharp(source,{raw:{width,height,channels:1}}).png().toBuffer();
    const referenceSvg=`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="black"/><image x="${(512-targetWidth)/2}" y="${(512-targetHeight)/2}" width="${targetWidth}" height="${targetHeight}" href="data:image/png;base64,${sourcePng.toString("base64")}"/></svg>`;
    const expectedMask=await sharp(Buffer.from(referenceSvg)).removeAlpha().greyscale().raw().toBuffer();
    const {data,info}=await sharp(new URL(`../../public/${file}`,import.meta.url).pathname).removeAlpha().raw().toBuffer({resolveWithObject:true});
    let intersection=0,union=0;
    for(let y=0;y<512;y++)for(let x=0;x<512;x++){
      const expected=expectedMask[y*512+x]>127;
      const actual=isInk(data,(y*info.width+x)*3);
      if(expected&&actual)intersection++;if(expected||actual)union++;
    }
    assert.ok(intersection/union>0.97,`${file} must match approved C including the kasra (overlap: ${intersection/union})`);
  }
});

test("uses public icon assets without competing App Router icon files", () => {
  for (const file of ["favicon.ico", "icon.png", "apple-icon.png"]) {
    assert.equal(existsSync(new URL(`../app/${file}`, import.meta.url)), false, `${file} must not duplicate metadata icons`);
  }
});

test("uses a soft neutral OG canvas with the approved logo and dark supporting copy", async () => {
  const artwork = readFileSync(new URL("../../public/og-image.png", import.meta.url));
  const corner = await sharp(artwork).extract({left:0,top:0,width:1,height:1}).removeAlpha().raw().toBuffer();
  assert.deepEqual([...corner],[244,245,247]);
  const proposition = await sharp(artwork).extract({left:270,top:425,width:660,height:120}).removeAlpha().raw().toBuffer();
  let ink=0;
  for(let p=0;p<proposition.length;p+=3) if(proposition[p]<100&&proposition[p+1]<100&&proposition[p+2]<100) ink++;
  assert.ok(ink>1000,"supporting copy is visible in dark ink on the neutral canvas");
});


test("social avatars retain the full mark inside circular crops and offer a transparent export", async () => {
  for(const variant of ["white","blue"]){
    const {data,info}=await sharp(new URL(`../../public/brand/riwaq-profile-${variant}-2048.png`,import.meta.url).pathname).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    assert.equal(info.width,2048);assert.equal(info.height,2048);
    const bg=variant==="white"?[255,255,255]:[37,99,235];
    assert.deepEqual([...data.subarray(0,3)],bg);
    let farthest=0,ink=0;
    for(let p=0;p<data.length;p+=4){
      if(Math.abs(data[p]-bg[0])+Math.abs(data[p+1]-bg[1])+Math.abs(data[p+2]-bg[2])<6)continue;
      const x=(p/4)%2048+0.5-1024,y=Math.floor(p/4/2048)+0.5-1024;
      farthest=Math.max(farthest,Math.hypot(x,y));ink++;
    }
    assert.ok(ink>10000);assert.ok(farthest<2048*0.4,`${variant} preserves all lettering inside circular avatar crop`);
  }
  const transparent=await sharp(new URL("../../public/brand/riwaq-wordmark-transparent.png",import.meta.url).pathname).ensureAlpha().raw().toBuffer();
  assert.equal(transparent[3],0,"the transparent export has no opaque background");
});

 test("in-app wordmarks have transparent backgrounds in primary and inverse variants", async () => {
  for (const variant of ["riwaq-wordmark", "riwaq-wordmark-inverse"]) {
    const {data,info}=await sharp(new URL(`../../public/brand/${variant}.svg`,import.meta.url).pathname).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    assert.equal(data[3],0);
    let transparent=0,visible=0;
    for(let p=3;p<data.length;p+=4) {if(data[p]===0)transparent++;if(data[p]>0)visible++;}
    assert.ok(transparent>info.width*info.height/2);
    assert.ok(visible>1000);
  }
});
