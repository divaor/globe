// @ts-nocheck
// The colour rules of the 3D city's materials in TSL (Look 1, docs/pompeii-3d-plan.md), for three's new renderer:
// the GLSL of src/city3d/materials.ts as of v0.87.0, ported by three.js's own transpiler (r187) and from here on
// edited by hand. The helpers first, then one function for each material (and its today's version where the GLSL
// had one under NOW); each returns the colour in linear light. Its inputs: the vertex's ext data (seed, face, how
// sure, one more number), the texture coordinates over 64, the world position and normal, the camera's position,
// and the How sure? switch with its four colours.
import { Fn, If, Loop, abs, add, clamp, cos, distance, dot, float, floor, fract, fwidth, int, length, max, min, mix, mod, mul, normalize, pow, select, sign, sin, smoothstep, step, sub, uv, vec2, vec3 } from 'three/tsl';

export const h12 = /*@__PURE__*/ Fn( ( [ p ] ) => {

	const p3 = fract( vec3( p.xyx ).mul( .1031 ) ).toVar();
	p3.addAssign( dot( p3, p3.yzx.add( 33.33 ) ) );

	return fract( p3.x.add( p3.y ).mul( p3.z ) );

}, { p: 'vec2', return: 'float' } );

export const h22 = /*@__PURE__*/ Fn( ( [ p ] ) => {

	const p3 = fract( vec3( p.xyx ).mul( vec3( .1031, .1030, .0973 ) ) ).toVar();
	p3.addAssign( dot( p3, p3.yzx.add( 33.33 ) ) );

	return fract( p3.xx.add( p3.yz ).mul( p3.zy ) );

}, { p: 'vec2', return: 'vec2' } );

export const vnoise = /*@__PURE__*/ Fn( ( [ p ] ) => {

	const i = floor( p );
	const f = fract( p );
	const u = f.mul( f ).mul( sub( 3., mul( 2., f ) ) );

	return mix( mix( h12( i ), h12( i.add( vec2( 1, 0 ) ) ), u.x ), mix( h12( i.add( vec2( 0, 1 ) ) ), h12( i.add( vec2( 1, 1 ) ) ), u.x ), u.y );

}, { p: 'vec2', return: 'float' } );

export const fbm = /*@__PURE__*/ Fn( ( [ p_immutable ] ) => {

	const p = p_immutable.toVar();
	const s = float( 0. ).toVar();
	const a = float( .5 ).toVar();

	Loop( 4, () => {

		s.addAssign( a.mul( vnoise( p ) ) );
		p.assign( p.mul( 2.03 ).add( 17.1 ) );
		a.mulAssign( .5 );

	} );

	return s;

}, { p: 'vec2', return: 'float' } );

// Stones: the distance to the nearest edge between cells, the cell's own random number.

export const voro = /*@__PURE__*/ Fn( ( [ p ] ) => {

	const n = floor( p );
	const f = fract( p );
	const mg = vec2( 0 ).toVar();
	const mr = vec2( 0 ).toVar();
	const md = float( 8. ).toVar();

	Loop( { start: int( - 1 ), end: 1, name: 'j', condition: '<=' }, ( { j } ) => {

		Loop( { start: int( - 1 ), end: 1, condition: '<=' }, ( { i } ) => {

			const g = vec2( i, j );
			const r = g.add( h22( n.add( g ) ).mul( .85 ) ).sub( f );
			const d = dot( r, r );

			If( d.lessThan( md ), () => {

				md.assign( d );
				mr.assign( r );
				mg.assign( g );

			} );

		} );

	} );

	const ed = float( 8. ).toVar();

	Loop( { start: int( - 1 ), end: 1, name: 'j', condition: '<=' }, ( { j } ) => {

		Loop( { start: int( - 1 ), end: 1, condition: '<=' }, ( { i } ) => {

			const g = mg.add( vec2( i, j ) );
			const r = g.add( h22( n.add( g ) ).mul( .85 ) ).sub( f );
			const d = r.sub( mr );

			If( dot( d, d ).greaterThan( 1e-5 ), () => {

				ed.assign( min( ed, dot( mul( .5, mr.add( r ) ), normalize( d ) ) ) );

			} );

		} );

	} );

	return vec2( ed, h12( n.add( mg ) ) );

}, { p: 'vec2', return: 'vec2' } );

// A line of width w at 0 in x, smoothed over a pixel.

export const line = /*@__PURE__*/ Fn( ( [ x, w ] ) => {

	const f = fwidth( x ).add( 1e-4 );

	return sub( 1., smoothstep( w.sub( f ), w.add( f ), abs( x ) ) );

}, { x: 'float', w: 'float', return: 'float' } );

export const lineW = /*@__PURE__*/ Fn( ( [ x, w, fw ] ) => {

	return sub( 1., smoothstep( w.sub( fw ), w.add( fw ), abs( x ) ) );

}, { x: 'float', w: 'float', fw: 'float', return: 'float' } );

export const band = /*@__PURE__*/ Fn( ( [ x, a, b ] ) => {

	const f = fwidth( x ).add( 1e-4 );

	return smoothstep( a.sub( f ), a.add( f ), x ).mul( sub( 1., smoothstep( b.sub( f ), b.add( f ), x ) ) );

}, { x: 'float', a: 'float', b: 'float', return: 'float' } );

// Where feet and wheels wore a street's stones smooth: a strip each side of its middle, fading out at its edges (as the
// look target's; hard edges showed as stripes once the worn stones shone more, materials.ts).
export const worn = /*@__PURE__*/ Fn( ( [ a ] ) => {

	return smoothstep( .35, .65, a ).mul( sub( 1., smoothstep( .8, 1.1, a ) ) );

}, { a: 'float', return: 'float' } );

export const srgb = /*@__PURE__*/ Fn( ( [ c ] ) => {

	return pow( c, vec3( 2.2 ) );

}, { c: 'vec3', return: 'vec3' } );

export const pick4 = /*@__PURE__*/ Fn( ( [ s, a, b, c, d ] ) => {

	return select( s.lessThan( .25 ), a, select( s.lessThan( .5 ), b, select( s.lessThan( .75 ), c, d ) ) );

}, { s: 'float', a: 'vec3', b: 'vec3', c: 'vec3', d: 'vec3', return: 'vec3' } );

const colour0 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Outside walls: a painted dado (red, black, ochre or grey) under cream, red or white plaster; dirtier near the street.

	const dado = pick4( seed, vec3( .56, .17, .12 ), vec3( .2, .17, .15 ), vec3( .77, .56, .24 ), vec3( .55, .52, .48 ) );
	const up = pick4( fract( seed.mul( 7.3 ) ), vec3( .92, .86, .73 ), vec3( .74, .33, .22 ), vec3( .93, .9, .83 ), vec3( .86, .74, .55 ) );
	const top = add( .3 + 1.05, mul( .1, h12( vec2( seed.mul( 91. ) ) ) ) );
	c.assign( select( y.lessThan( top ), dado, up ) );
	c.assign( mix( c, vec3( .15, .1, .08 ), line( y.sub( top ), .025 ).mul( sub( 1., far ) ) ) );

	If( vExt.w.greaterThan( .5 ).and( y.greaterThan( 3.6 ) ), () => {

		c.mulAssign( .94 );
		c.assign( mix( c, vec3( .7, .68, .62 ), band( y, 3.55, 3.75 ) ) );

	} );

	c.mulAssign( add( .9, mul( .12, fbm( uv.mul( vec2( 1.5, 3. ) ) ) ) ) );
	c.mulAssign( mix( .78, 1., smoothstep( .3, 1.2, y ) ) );

	If( face.greaterThan( 1.5 ).and( face.lessThan( 2.5 ) ), () => {

		c.assign( vec3( .66, .34, .22 ).mul( add( .85, mul( .2, h12( floor( uv.mul( 3. ) ) ) ) ) ) );

	} );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour1 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Rooms: a dark dado, then big red, yellow or white panels between narrow bands, a white frieze above; some plain.

	const kind = seed;
	const panel = select( kind.lessThan( .3 ), vec3( .62, .14, .1 ), select( kind.lessThan( .55 ), vec3( .86, .64, .26 ), select( kind.lessThan( .75 ), vec3( .9, .87, .8 ), vec3( .86, .82, .73 ) ) ) );
	const bandC = select( kind.lessThan( .3 ), vec3( .14, .12, .11 ), select( kind.lessThan( .55 ), vec3( .62, .14, .1 ), select( kind.lessThan( .75 ), vec3( .62, .14, .1 ), vec3( .8, .75, .66 ) ) ) );
	const plain = step( .75, kind );
	const u = uv.x;
	const pw = float( 2.3 );
	const k = fract( u.div( pw ) ).mul( pw );
	c.assign( panel );

	If( y.lessThan( 1.25 ), () => {

		c.assign( mix( vec3( .16, .14, .13 ), vec3( .55, .45, .38 ), plain ) );

	} ).ElseIf( y.lessThan( 3.1 ), () => {

		const inB = band( k, 0., .5 );
		c.assign( mix( panel, bandC, inB.mul( sub( 1., plain ) ) ) );
		const fr = max( line( k.sub( .62 ), .015 ), line( k.sub( pw.sub( .12 ) ), .015 ) ).toVar();
		fr.assign( max( fr, max( line( y.sub( 1.42 ), .015 ), line( y.sub( 2.95 ), .015 ) ).mul( band( k, .62, pw.sub( .12 ) ) ) ) );
		c.assign( mix( c, select( kind.lessThan( .55 ), vec3( .95, .9, .75 ), vec3( .55, .12, .08 ) ), fr.mul( sub( 1., plain ) ).mul( sub( 1., far ) ) ) );

	} ).Else( () => {

		c.assign( vec3( .92, .9, .84 ) );

	} );

	c.assign( mix( c, vec3( .15, .1, .08 ), line( y.sub( 1.25 ), .02 ).mul( sub( 1., far ) ).mul( sub( 1., plain ) ) ) );
	c.mulAssign( add( .92, mul( .1, fbm( uv.mul( 2. ) ) ) ) );

	If( face.greaterThan( 1.5 ).and( face.lessThan( 2.5 ) ), () => {

		c.assign( vec3( .6, .56, .5 ).mul( add( .85, mul( .2, h12( floor( uv.mul( 4. ) ) ) ) ) ) );

	} );

	If( face.greaterThan( 2.5 ), () => {

		c.assign( vec3( .9, .86, .78 ) );

	} );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour2 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// The ruins: rough stonework (lava, tuff and limestone) in grey mortar, the odd patch of old plaster low down.

	const p = uv.mul( vec2( 4.2, 4.8 ) ).add( seed.mul( 13. ) );
	const v = voro( p );
	const st = select( v.y.lessThan( .35 ), vec3( .36, .34, .33 ), select( v.y.lessThan( .7 ), vec3( .7, .6, .44 ), vec3( .76, .72, .62 ) ) ).toVar();
	st.mulAssign( add( .85, mul( .3, h12( vec2( v.y.mul( 99. ) ) ) ) ) );
	const mortar = sub( 1., smoothstep( .04, add( .09, mul( .06, far ) ), v.x ) );
	c.assign( mix( st, vec3( .62, .6, .56 ), mortar ) );
	const pch = step( .62, fbm( uv.mul( 1.3 ).add( seed.mul( 5. ) ) ) ).mul( step( y, 1.4 ) );
	c.assign( mix( c, select( face.lessThan( .5 ), vec3( .62, .25, .18 ), vec3( .66, .2, .14 ) ), pch.mul( .85 ) ) );
	c.mulAssign( mix( .72, 1., smoothstep( .3, 1.4, y ) ) );

	If( face.greaterThan( 1.5 ).and( face.lessThan( 2.5 ) ), () => {

		c.assign( mix( vec3( .5, .47, .42 ), vec3( .42, .5, .3 ), step( .55, fbm( xz.mul( 2. ) ) ) ) );

	} );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour3 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Roof tiles: flat tiles in rows down the slope, round tiles over their joints.

	const n = vWNrm.xz;
	const d = select( length( n ).greaterThan( .05 ), normalize( n ), vec2( 1, 0 ) );
	const across = dot( xz, vec2( d.y.negate(), d.x ) );
	const along = dot( xz, d );
	const t = fract( across.div( .42 ) ).sub( .5 );
	const row = floor( along.div( .62 ) );
	const id = h12( vec2( floor( across.div( .42 ) ), row ) );
	const base = mix( vec3( .7, .34, .2 ), vec3( .8, .47, .29 ), id );
	const imb = sub( 1., smoothstep( .1, .16, abs( t ) ) );
	c.assign( base.mul( add( .82, mul( .1, h12( vec2( row, floor( across.div( .42 ) ).add( 3. ) ) ) ) ) ) );
	c.assign( mix( c, base.mul( add( 1.05, mul( .1, cos( t.mul( 18. ) ) ) ) ), imb.mul( sub( 1., far.mul( .7 ) ) ) ) );
	c.mulAssign( sub( 1., mul( .25, line( fract( along.div( .62 ) ).sub( .02 ), .03 ) ).mul( sub( 1., imb ) ).mul( sub( 1., far ) ) ) );
	c.mulAssign( add( .9, mul( .15, fbm( xz.mul( .4 ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour4 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Basalt paving: big polygonal blocks, worn smooth in the middle and grooved by the carts' wheels.

	const v = voro( xz.mul( 1.55 ) );
	c.assign( vec3( .26, .27, .29 ).mul( add( .8, mul( .4, v.y ) ) ) );
	c.assign( mix( c, vec3( .14, .14, .15 ), sub( 1., smoothstep( .02, add( .06, mul( .06, far ) ), v.x ) ) ) );
	const a = abs( uv.x );
	const rut = line( a.sub( .72 ), .07 );
	c.assign( mix( c, c.mul( 1.18 ).add( .02 ), worn( a ).mul( .5 ) ) );
	c.assign( mix( c, vec3( .11, .11, .12 ), rut.mul( .8 ).mul( sub( 1., far.mul( .6 ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour5 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Pavements: beaten earth and broken pottery, with white stones set in.

	c.assign( mix( vec3( .6, .47, .36 ), vec3( .66, .55, .43 ), fbm( xz.mul( .8 ) ) ) );
	const g = xz.mul( 6. );
	const dot_ = step( .82, h12( floor( g ) ) ).mul( sub( 1., smoothstep( .15, .3, length( fract( g ).sub( .5 ) ) ) ) );
	c.assign( mix( c, vec3( .9, .88, .82 ), dot_.mul( sub( 1., far ) ) ) );
	c.mulAssign( add( .9, mul( .15, vnoise( xz.mul( 3. ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour6 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Kerbs: long blocks of grey stone.

	const u = uv.x.div( .95 );
	const k = floor( u );
	c.assign( vec3( .48, .46, .43 ).mul( add( .85, mul( .25, h12( vec2( k, 3. ) ) ) ) ) );
	c.mulAssign( sub( 1., mul( .5, line( fract( u ).sub( .01 ), .012 ) ).mul( sub( 1., far ) ) ) );
	c.mulAssign( add( .88, mul( .2, fbm( uv.mul( 4. ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour7 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Floors: pink mortar with crushed pottery (cocciopesto) and rows of white chips; some rooms black and white.

	const zone = h12( floor( xz.div( 7. ) ) );
	c.assign( select( zone.lessThan( .75 ), vec3( .63, .37, .29 ), vec3( .18, .17, .17 ) ) );
	c.mulAssign( add( .9, mul( .15, fbm( xz.mul( 2. ) ) ) ) );
	const g = xz.div( .22 );
	const dot_ = sub( 1., smoothstep( .08, .14, length( fract( g ).sub( .5 ) ) ) );
	c.assign( mix( c, vec3( .92, .9, .85 ), dot_.mul( sub( 1., far ) ).mul( .9 ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour8 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Gardens: earth, grass and shrubs.

	const f = fbm( xz.mul( .7 ) );
	c.assign( mix( vec3( .47, .37, .25 ), vec3( .36, .47, .2 ), smoothstep( .35, .6, f ) ) );
	c.assign( mix( c, vec3( .2, .33, .14 ), step( .68, fbm( xz.mul( 1.6 ).add( 4. ) ) ) ) );
	c.mulAssign( add( .9, mul( .15, vnoise( xz.mul( 6. ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour9 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Marble: white with grey veins.

	const v = abs( sin( xz.x.mul( 2.1 ).add( xz.y.mul( 1.3 ) ).add( fbm( xz.mul( 1.5 ) ).mul( 7. ) ) ) );
	c.assign( vec3( .91, .9, .87 ).sub( vec3( .25 ).mul( sub( 1., smoothstep( 0., .08, v ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour9Now = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Marble: white with grey veins.

	const v = abs( sin( xz.x.mul( 2.1 ).add( xz.y.mul( 1.3 ) ).add( fbm( xz.mul( 1.5 ) ).mul( 7. ) ) ) );
	c.assign( vec3( .91, .9, .87 ).sub( vec3( .25 ).mul( sub( 1., smoothstep( 0., .08, v ) ) ) ) );
	c.assign( mix( c.mul( vec3( .86, .84, .8 ) ), vec3( .55, .52, .47 ), mul( .25, fbm( xz.mul( 3. ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour10 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Today's ground in the houses: dust and gravel, tufts of grass, scraps of the old floors.

	const f = fbm( xz.mul( .6 ) );
	c.assign( mix( vec3( .64, .58, .5 ), vec3( .56, .5, .43 ), vnoise( xz.mul( 4. ) ) ) );
	c.assign( mix( c, vec3( .45, .52, .3 ), smoothstep( .58, .68, f ) ) );
	c.assign( mix( c, vec3( .6, .38, .3 ), step( .66, fbm( xz.mul( .35 ).add( 9. ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour11 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// The model's sides: the ground below the town, in layers.

	const l = y.add( mul( .25, fbm( xz.mul( .3 ) ) ) );
	c.assign( select( l.greaterThan( - .4 ), vec3( .42, .33, .25 ), select( l.greaterThan( - 1.4 ), vec3( .33, .3, .28 ), select( l.greaterThan( - 2.2 ), vec3( .47, .39, .3 ), vec3( .36, .29, .23 ) ) ) ) );
	c.mulAssign( add( .9, mul( .12, vnoise( vec2( xz.x.add( xz.y ), y ).mul( 3. ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour12 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();
	c.assign( vec3( .4, .39, .38 ).mul( add( .85, mul( .2, vnoise( xz.mul( 9. ) ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour13 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();
	c.assign( mix( vec3( .74, .44, .29 ), vec3( .82, .58, .4 ), seed ).mul( add( .9, mul( .1, sin( y.mul( 40. ) ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour14 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Counters faced with broken marble of many colours; a white slab on top.

	If( vWNrm.y.greaterThan( .7 ), () => {

		c.assign( vec3( .88, .86, .82 ).mul( add( .92, mul( .1, fbm( xz.mul( 4. ) ) ) ) ) );

	} ).Else( () => {

		const v = voro( vec2( dot( xz, vec2( .7, .7 ) ), y ).mul( 7. ) );
		c.assign( pick4( v.y, vec3( .9, .88, .84 ), vec3( .55, .62, .55 ), vec3( .8, .62, .58 ), vec3( .86, .74, .45 ) ) );
		c.assign( mix( c, vec3( .55, .52, .48 ), sub( 1., smoothstep( .03, .07, v.x ) ) ) );

	} );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour15 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();
	c.assign( mix( vec3( .56, .42, .33 ), vec3( .25, .22, .2 ), smoothstep( 1.6, 2.4, y ) ).mul( add( .85, mul( .2, fbm( xz.mul( 5. ).add( y ) ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour16 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();
	c.assign( vec3( .34, .33, .33 ).mul( add( .8, mul( .35, vnoise( vec2( xz.x.add( xz.y ), y ).mul( 14. ) ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour17 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// The shrine's painting: the household gods between garlands, two snakes below.

	const q = uv;
	c.assign( vec3( .93, .86, .66 ) );
	const fr = sub( 1., band( q.x, .05, .95 ).mul( band( q.y, .06, .94 ) ) );
	c.assign( mix( c, vec3( .62, .14, .1 ), fr ) );
	const snake = line( q.y.sub( .2 ).sub( mul( .06, sin( q.x.mul( 18. ) ) ) ), .018 ).mul( band( q.x, .1, .9 ) );
	c.assign( mix( c, vec3( .25, .45, .2 ), snake ) );
	const g = line( q.y.sub( .82 ).add( mul( .1, sin( q.x.mul( 3.1416 ).mul( 3. ) ) ).mul( sign( sin( q.x.mul( 3.1416 ).mul( 3. ) ) ) ) ), .03 ).mul( band( q.x, .08, .92 ) );
	c.assign( mix( c, vec3( .3, .5, .25 ), g ) );

	Loop( 2, ( { i } ) => {

		const cx = select( i.equal( 0 ), .3, .7 );
		const body = sub( 1., smoothstep( .95, 1., length( q.sub( vec2( cx, .48 ) ).div( vec2( .07, .2 ) ) ) ) );
		const head = sub( 1., smoothstep( .9, 1., length( q.sub( vec2( cx, .72 ) ).div( vec2( .035, .05 ) ) ) ) );
		c.assign( mix( c, vec3( .55, .2, .14 ), max( body, head ) ) );

	} );

	c.assign( mix( c, vec3( .75, .65, .5 ), sub( 1., smoothstep( .95, 1., length( q.sub( vec2( .5, .34 ) ).div( vec2( .08, .1 ) ) ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour17Now = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// The shrine's painting: the household gods between garlands, two snakes below.

	const q = uv;
	c.assign( vec3( .93, .86, .66 ) );
	const fr = sub( 1., band( q.x, .05, .95 ).mul( band( q.y, .06, .94 ) ) );
	c.assign( mix( c, vec3( .62, .14, .1 ), fr ) );
	const snake = line( q.y.sub( .2 ).sub( mul( .06, sin( q.x.mul( 18. ) ) ) ), .018 ).mul( band( q.x, .1, .9 ) );
	c.assign( mix( c, vec3( .25, .45, .2 ), snake ) );
	const g = line( q.y.sub( .82 ).add( mul( .1, sin( q.x.mul( 3.1416 ).mul( 3. ) ) ).mul( sign( sin( q.x.mul( 3.1416 ).mul( 3. ) ) ) ) ), .03 ).mul( band( q.x, .08, .92 ) );
	c.assign( mix( c, vec3( .3, .5, .25 ), g ) );

	Loop( 2, ( { i } ) => {

		const cx = select( i.equal( 0 ), .3, .7 );
		const body = sub( 1., smoothstep( .95, 1., length( q.sub( vec2( cx, .48 ) ).div( vec2( .07, .2 ) ) ) ) );
		const head = sub( 1., smoothstep( .9, 1., length( q.sub( vec2( cx, .72 ) ).div( vec2( .035, .05 ) ) ) ) );
		c.assign( mix( c, vec3( .55, .2, .14 ), max( body, head ) ) );

	} );

	c.assign( mix( c, vec3( .75, .65, .5 ), sub( 1., smoothstep( .95, 1., length( q.sub( vec2( .5, .34 ) ).div( vec2( .08, .1 ) ) ) ) ) ) );
	c.assign( mix( c, vec3( .78, .72, .62 ), add( .45, mul( .4, step( .55, fbm( q.mul( 6. ) ) ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour18 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();
	c.assign( vec3( .66, .38, .25 ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour19 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Rainwater in the atrium's basin, with the sky in it.

	const V = normalize( camPos.sub( vWPos ) );
	const fres = pow( sub( 1., max( V.y, 0. ) ), 3. );
	c.assign( mix( vec3( .16, .3, .32 ), vec3( .62, .75, .85 ), add( .35, mul( .55, fres ) ) ).mul( add( .92, mul( .1, vnoise( xz.mul( 5. ) ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour20 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Columns: in AD 79 stuccoed, red below and fluted white above; today the bare stone.

	const fl = add( .88, mul( .12, cos( uv.x.mul( 6.2832 ).mul( 18. ) ) ) );
	c.assign( select( y.lessThan( 1.6 ), vec3( .64, .16, .11 ), vec3( .93, .91, .86 ).mul( mix( 1., fl, sub( 1., far ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour20Now = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Columns: in AD 79 stuccoed, red below and fluted white above; today the bare stone.

	c.assign( vec3( .66, .62, .55 ).mul( add( .8, mul( .3, fbm( vec2( uv.x.mul( 10. ), y.mul( 3. ) ) ) ) ) ) );
	c.assign( mix( c, vec3( .88, .86, .8 ), step( .7, fbm( vec2( uv.x.mul( 6. ), y.mul( 2. ) ) ) ).mul( step( y, 2. ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour21 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();
	c.assign( vec3( .45, .3, .18 ).mul( add( .8, mul( .25, vnoise( vec2( uv.x.mul( 2. ), uv.y.mul( 30. ) ) ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour22 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Over the parts still buried: grass and scrub, dry patches, the grey-brown ash and pumice showing on the banks.

	const f = fbm( xz.mul( .25 ) );
	c.assign( mix( vec3( .42, .5, .26 ), vec3( .33, .43, .2 ), smoothstep( .35, .65, f ) ) );
	c.assign( mix( c, vec3( .62, .58, .42 ), step( .68, fbm( xz.mul( .5 ).add( 3. ) ) ).mul( .55 ) ) );
	c.assign( mix( c, vec3( .5, .45, .4 ), sub( 1., smoothstep( .72, .93, vWNrm.y ) ).mul( .85 ) ) );
	c.mulAssign( add( .9, mul( .15, vnoise( xz.mul( 2. ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour23 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Leaves: olives, fruit trees and pines; cypresses darker.

	c.assign( mix( vec3( .24, .34, .15 ), vec3( .33, .42, .2 ), seed ) );

	If( vExt.w.greaterThan( .5 ), () => {

		c.assign( vec3( .14, .25, .13 ) );

	} );

	c.mulAssign( add( .78, mul( .3, vnoise( xz.mul( 3. ).add( y.mul( 2. ) ) ) ) ) );
	c.mulAssign( add( .72, mul( .38, smoothstep( - .4, 1., vWNrm.y ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour24 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// The town wall: courses of big squared blocks of tuff and limestone.

	const row = floor( y.div( .62 ) );
	const u = uv.x.add( mod( row, 2. ).mul( .6 ) );
	const id = vec2( floor( u.div( 1.25 ) ), row );
	c.assign( mix( vec3( .74, .68, .55 ), vec3( .63, .61, .56 ), h12( id ) ) );
	const j = max( line( fract( y.div( .62 ) ).sub( .5 ), .03 ), line( fract( u.div( 1.25 ) ).sub( .5 ), .015 ) );
	c.assign( mix( c, vec3( .47, .44, .4 ), j.mul( sub( 1., far ) ) ) );
	c.mulAssign( add( .88, mul( .2, fbm( vec2( u, y ).mul( 2. ) ) ) ) );

	If( face.greaterThan( 1.5 ).and( face.lessThan( 2.5 ) ), () => {

		c.assign( vec3( .6, .57, .5 ).mul( add( .85, mul( .2, fbm( xz ) ) ) ) );

	} );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour24Now = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// The town wall: courses of big squared blocks of tuff and limestone.

	const row = floor( y.div( .62 ) );
	const u = uv.x.add( mod( row, 2. ).mul( .6 ) );
	const id = vec2( floor( u.div( 1.25 ) ), row );
	c.assign( mix( vec3( .74, .68, .55 ), vec3( .63, .61, .56 ), h12( id ) ) );
	const j = max( line( fract( y.div( .62 ) ).sub( .5 ), .03 ), line( fract( u.div( 1.25 ) ).sub( .5 ), .015 ) );
	c.assign( mix( c, vec3( .47, .44, .4 ), j.mul( sub( 1., far ) ) ) );
	c.mulAssign( add( .88, mul( .2, fbm( vec2( u, y ).mul( 2. ) ) ) ) );

	If( face.greaterThan( 1.5 ).and( face.lessThan( 2.5 ) ), () => {

		c.assign( vec3( .6, .57, .5 ).mul( add( .85, mul( .2, fbm( xz ) ) ) ) );

	} );

	c.assign( mix( c, c.mul( vec3( .82, .84, .78 ) ), mul( .6, fbm( vec2( u, y ).mul( .7 ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour25 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// The arena: sand; today trodden earth and grass.

	c.assign( mix( vec3( .84, .74, .56 ), vec3( .77, .67, .5 ), fbm( xz.mul( .6 ) ) ).mul( add( .92, mul( .1, vnoise( xz.mul( 8. ) ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour25Now = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// The arena: sand; today trodden earth and grass.

	c.assign( mix( vec3( .84, .74, .56 ), vec3( .77, .67, .5 ), fbm( xz.mul( .6 ) ) ).mul( add( .92, mul( .1, vnoise( xz.mul( 8. ) ) ) ) ) );
	c.assign( mix( vec3( .55, .5, .4 ), vec3( .45, .52, .3 ), smoothstep( .4, .65, fbm( xz.mul( .3 ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour26 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// The forum's paving: slabs of travertine in rows.

	const g = xz.div( vec2( 1.6, .9 ) ).toVar();
	g.x.addAssign( mod( floor( g.y ), 2. ).mul( .5 ) );
	const id = floor( g );
	const f = fract( g );
	c.assign( mix( vec3( .87, .84, .76 ), vec3( .78, .75, .68 ), h12( id ) ) );
	c.assign( mix( c, vec3( .55, .52, .46 ), max( line( f.x, .02 ), line( f.y, .035 ) ).mul( sub( 1., far ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour26Now = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// The forum's paving: slabs of travertine in rows.

	const g = xz.div( vec2( 1.6, .9 ) ).toVar();
	g.x.addAssign( mod( floor( g.y ), 2. ).mul( .5 ) );
	const id = floor( g );
	const f = fract( g );
	c.assign( mix( vec3( .87, .84, .76 ), vec3( .78, .75, .68 ), h12( id ) ) );
	c.assign( mix( c, vec3( .55, .52, .46 ), max( line( f.x, .02 ), line( f.y, .035 ) ).mul( sub( 1., far ) ) ) );
	c.assign( mix( c.mul( .92 ), vec3( .5, .55, .35 ), step( .72, fbm( xz.mul( .4 ) ) ).mul( .5 ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour27 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Painted notices (v0.84.0): election appeals and shows announced in red and black letters on whitewash. The letters
	// are made up, strokes chosen at random in each cell, so they read as writing from the street without saying anything.

	const q = uv;
	const Wn = vExt.w.div( 10. );
	c.assign( vec3( .94, .92, .86 ).mul( add( .93, mul( .08, fbm( q.mul( 4. ).add( seed.mul( 9. ) ) ) ) ) ) );
	const r0 = add( .1, mul( .06, fract( seed.mul( 13. ) ) ) );
	const ink = float( 0. ).toVar();
	const black = float( 0. ).toVar();

	Loop( 3, ( { i } ) => {

		const fi = float( i );
		const h = select( i.equal( 0 ), .24, .14 );
		const top = r0.add( select( i.equal( 0 ), 0., select( i.equal( 1 ), .36, .58 ) ) );
		const yy = q.y.sub( top ).div( h );
		const cw = h.mul( .72 );
		const ind = add( .1, mul( .3, h12( vec2( seed.mul( 7. ), fi ) ) ) );
		const xx = q.x.sub( ind ).div( cw );
		const rowEnd = floor( Wn.sub( .1 ).sub( ind ).div( cw ).mul( select( i.equal( 0 ), 1., add( .7, mul( .3, h12( vec2( fi, seed ) ) ) ) ) ) );
		const inRow = step( 0., yy ).mul( step( yy, 1. ) ).mul( step( 0., xx ) ).mul( step( xx, rowEnd ) );
		const id = floor( xx );
		const f = vec2( fract( xx ), yy );
		const fx = fwidth( xx ).add( 1e-4 );
		const fy = fwidth( yy ).add( 1e-4 );
		const sw = float( .075 );
		const g = h12( vec2( id.add( seed.mul( 31. ) ), fi.mul( 7. ).add( 1. ) ) );
		const b1 = h12( vec2( id, fi.add( 3. ) ) );
		const b2 = h12( vec2( id.add( 5. ), fi ) );
		const b3 = h12( vec2( id.add( 9. ), fi.add( 2. ) ) );
		const s = step( .25, b1 ).mul( lineW( f.x.sub( .22 ), sw, fx ) ).mul( band( f.y, .08, .92 ) ).toVar();
		s.assign( max( s, step( .55, b2 ).mul( lineW( f.x.sub( .76 ), sw, fx ) ).mul( band( f.y, .08, .92 ) ) ) );
		s.assign( max( s, step( .6, b3 ).mul( lineW( f.y.sub( .12 ), sw, fy ) ).mul( band( f.x, .2, .8 ) ) ) );
		s.assign( max( s, step( .62, b1.mul( .6 ).add( b2.mul( .5 ) ) ).mul( lineW( f.y.sub( .5 ), sw, fy ) ).mul( band( f.x, .2, .8 ) ) ) );
		s.assign( max( s, step( .55, b3.mul( .8 ).add( b2.mul( .3 ) ) ).mul( lineW( f.y.sub( .88 ), sw, fy ) ).mul( band( f.x, .2, .8 ) ) ) );
		s.assign( max( s, step( .78, g ).mul( lineW( f.x.sub( .22 ).sub( f.y.sub( .08 ).mul( .6 ) ), sw, fx ) ).mul( band( f.y, .08, .92 ) ) ) );
		s.mulAssign( inRow.mul( step( .14, g ) ) );
		ink.assign( max( ink, s ) );
		black.assign( max( black, s.mul( step( 1.5, fi ) ) ) );

	} );

	const inkC = select( black.greaterThan( .5 ), vec3( .13, .11, .1 ), vec3( .62, .12, .08 ) );
	c.assign( mix( c, inkC, ink.mul( sub( 1., far.mul( .55 ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) ).toVar();
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour28 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Bronze (v0.85.0): the statues in the houses; dark brown, brighter where it faces the sky.

	c.assign( mix( vec3( .3, .21, .11 ), vec3( .52, .38, .2 ), fbm( uv.mul( 6. ).add( seed.mul( 3. ) ) ) ) );
	c.mulAssign( add( .85, mul( .35, smoothstep( .2, 1., vWNrm.y ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour29 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Paving stones (v0.87.0, the crossroads): each block of lava its own, a tone of its own; worn smooth in the middle of
	// the street and grooved by the carts' wheels; their sides, down in the joints, dark.

	c.assign( vec3( .26, .27, .29 ).mul( add( .78, mul( .44, seed ) ) ) );
	c.mulAssign( add( .9, mul( .18, fbm( xz.mul( 3. ).add( seed.mul( 7. ) ) ) ) ) );
	const a = abs( uv.x );
	c.assign( mix( c, c.mul( 1.18 ).add( .02 ), worn( a ).mul( .5 ) ) );
	c.assign( mix( c, vec3( .11, .11, .12 ), line( a.sub( .72 ), .07 ).mul( .8 ).mul( sub( 1., far.mul( .6 ) ) ) ) );
	c.mulAssign( mix( .55, 1., smoothstep( .3, .8, vWNrm.y ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour30 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Cloth (v0.87.0): awnings of linen, plain, striped red or brown, or dyed ochre; sacks of undyed hemp.

	const k = int( vExt.w.add( .5 ) );
	const linen = vec3( .86, .82, .72 );
	const st = band( fract( uv.x.div( .6 ) ), 0., .3 ).mul( sub( 1., far ) );
	c.assign( select( k.equal( 0 ), linen, select( k.equal( 1 ), mix( linen, vec3( .58, .2, .13 ), st ), select( k.equal( 2 ), vec3( .8, .6, .3 ), mix( linen, vec3( .45, .32, .2 ), st ) ) ) ) );
	c.mulAssign( add( .9, mul( .12, fbm( uv.mul( 3. ).add( seed.mul( 5. ) ) ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour31 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// Baskets of willow: a weave of light and dark strands.

	const wv = step( .5, fract( uv.x.mul( 36. ) ) ).mul( step( .5, fract( uv.y.mul( 22. ) ) ) ).add( step( fract( uv.x.mul( 36. ) ), .5 ).mul( step( fract( uv.y.mul( 22. ) ), .5 ) ) );
	c.assign( vec3( .6, .46, .28 ).mul( add( .8, mul( .25, mix( .5, wv, sub( 1., far ) ) ) ) ).mul( add( .9, mul( .2, seed ) ) ) );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

const colour32 = /*@__PURE__*/ Fn( ( [ vExt, vTuv, vWPos, vWNrm, camPos, uSure, uSureC0, uSureC1, uSureC2, uSureC3 ] ) => {

	const seed = vExt.x.div( 255. );
	const face = vExt.y;
	const uv = vTuv;
	const xz = vWPos.xz;
	const y = vWPos.y;
	const far = smoothstep( 25., 140., distance( camPos, vWPos ) );
	const c = vec3( .8 ).toVar();

	// What the baskets held, heaped: apples, pomegranates, figs, onions, olives or eggs; or a loaf (6), scored into eight.

	const k = int( vExt.w.add( .5 ) );
	const b = select( k.equal( 0 ), vec3( .66, .18, .08 ), select( k.equal( 1 ), vec3( .62, .14, .1 ), select( k.equal( 2 ), vec3( .3, .15, .26 ), select( k.equal( 3 ), vec3( .74, .52, .3 ), select( k.equal( 4 ), vec3( .2, .22, .12 ), select( k.equal( 5 ), vec3( .9, .86, .76 ), vec3( .72, .46, .22 ) ) ) ) ) ) );

	If( k.equal( 6 ), () => {

		c.assign( b.mul( add( .85, mul( .2, fbm( xz.mul( 20. ) ) ) ) ) );
		const q = uv;

		// around (0-1) and up (m)

		c.assign( mix( c, b.mul( .55 ), line( fract( q.x.mul( 8. ) ).sub( .5 ), .03 ).mul( step( .03, q.y ) ).mul( sub( 1., far ) ) ) );

	} ).Else( () => {

		const v = voro( xz.mul( 17. ).add( seed.mul( 7. ) ) );
		c.assign( b.mul( add( .75, mul( .45, v.y ) ) ) );

		If( k.equal( 0 ), () => {

			c.assign( mix( c, vec3( .75, .55, .18 ), step( .6, v.y ).mul( .7 ) ) );

		} );

		c.assign( mix( c, b.mul( .3 ), sub( 1., smoothstep( .02, .1, v.x ) ).mul( sub( 1., far ) ) ) );

	} );

	If( uSure.greaterThan( .5 ), () => {

		const k = int( vExt.z.add( .5 ) );
		const s = select( k.equal( 0 ), uSureC0, select( k.equal( 1 ), uSureC1, select( k.equal( 2 ), uSureC2, uSureC3 ) ) );
		const l = dot( c, vec3( .3, .55, .15 ) );
		c.assign( s.mul( add( .78, mul( .35, l ) ) ) );

	} );

	return srgb( clamp( c, 0., 1. ) );

}, { vExt: 'vec4', vTuv: 'vec2', vWPos: 'vec3', vWNrm: 'vec3', camPos: 'vec3', uSure: 'float', uSureC0: 'vec3', uSureC1: 'vec3', uSureC2: 'vec3', uSureC3: 'vec3', return: 'vec3' } );

/** Each material's colour, by its number in MATS: AD 79's and, where it differs, today's. */
export const COLOURS: Record<number, { then: any; now: any }> = {
  0: { then: colour0, now: colour0 },
  1: { then: colour1, now: colour1 },
  2: { then: colour2, now: colour2 },
  3: { then: colour3, now: colour3 },
  4: { then: colour4, now: colour4 },
  5: { then: colour5, now: colour5 },
  6: { then: colour6, now: colour6 },
  7: { then: colour7, now: colour7 },
  8: { then: colour8, now: colour8 },
  9: { then: colour9, now: colour9Now },
  10: { then: colour10, now: colour10 },
  11: { then: colour11, now: colour11 },
  12: { then: colour12, now: colour12 },
  13: { then: colour13, now: colour13 },
  14: { then: colour14, now: colour14 },
  15: { then: colour15, now: colour15 },
  16: { then: colour16, now: colour16 },
  17: { then: colour17, now: colour17Now },
  18: { then: colour18, now: colour18 },
  19: { then: colour19, now: colour19 },
  20: { then: colour20, now: colour20Now },
  21: { then: colour21, now: colour21 },
  22: { then: colour22, now: colour22 },
  23: { then: colour23, now: colour23 },
  24: { then: colour24, now: colour24Now },
  25: { then: colour25, now: colour25Now },
  26: { then: colour26, now: colour26Now },
  27: { then: colour27, now: colour27 },
  28: { then: colour28, now: colour28 },
  29: { then: colour29, now: colour29 },
  30: { then: colour30, now: colour30 },
  31: { then: colour31, now: colour31 },
  32: { then: colour32, now: colour32 },
};
