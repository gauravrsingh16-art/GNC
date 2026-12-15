import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { Color, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, Object3D, PCFSoftShadowMap } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { coins, gems, mazeDepth, mazeWidth, sampleRoute, walls, world, type Tile } from './maze';

type SceneProps = { active: boolean; moving: boolean; onContextLost: () => void };

function MazeWalls() {
  const instances = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = instances.current!;
    const transform = new Object3D();
    walls.forEach((tile, index) => {
      const [x, z] = world(tile);
      transform.position.set(x, 0.34, z);
      transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
    });
    // Color the upward-facing bevels and tops without a second draw call.
    const geometry = new RoundedBoxGeometry(0.96, 0.68, 0.96, 1, 0.09);
    const normals = geometry.getAttribute('normal');
    const colors = new Float32Array(normals.count * 3);
    const side = new Color('#2d5bff');
    const top = new Color('#83b0ff');
    const color = new Color();
    for (let i = 0; i < normals.count; i++) {
      color.copy(side).lerp(top, Math.max(0, normals.getY(i)) ** 4);
      color.toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    mesh.geometry = geometry;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    return () => geometry.dispose();
  }, []);
  return (
    <instancedMesh ref={instances} args={[undefined, undefined, walls.length]} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.68} metalness={0.08} />
    </instancedMesh>
  );
}

function Pickups({ tiles, gem, timeline }: { tiles: Tile[]; gem?: boolean; timeline: { current: number } }) {
  const instances = useRef<InstancedMesh>(null);
  const transform = useMemo(() => new Object3D(), []);
  const positions = useMemo(() => tiles.map(world), [tiles]);
  // Only pickups have HDR colors above the bloom threshold. Walls, floor,
  // actors and eyes stay below it, so they cannot contribute to the bloom pass.
  const color = useMemo(() => new Color(gem ? '#72efc4' : '#ffbf47').multiplyScalar(3), [gem]);
  useLayoutEffect(() => { instances.current!.instanceMatrix.setUsage(DynamicDrawUsage); }, []);
  useFrame(() => {
    const mesh = instances.current!;
    const time = timeline.current;
    positions.forEach(([x, z], index) => {
      transform.position.set(x, (gem ? 0.65 : 0.4) + Math.sin(time * 2.3 + index * 0.7) * 0.08, z);
      transform.rotation.set(gem ? 0.12 : Math.PI / 2, time * (gem ? 0.85 : 0.65) + index * 0.25, 0);
      transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={instances} args={[undefined, undefined, tiles.length]} frustumCulled={false}>
      {gem ? <octahedronGeometry args={[0.37, 0]} /> : <cylinderGeometry args={[0.16, 0.16, 0.075, 10]} />}
      <meshBasicMaterial color={color} toneMapped={false} />
    </instancedMesh>
  );
}

function Actors({ timeline }: { timeline: { current: number } }) {
  const player = useRef<Group>(null);
  const enemy = useRef<Group>(null);
  const sample = useMemo(() => ({ x: 0, z: 0, heading: 0 }), []);
  useFrame(() => {
    const time = timeline.current;
    const distance = time * 2.65;
    sampleRoute(distance, sample);
    player.current!.position.set(sample.x, 0.47 + Math.abs(Math.sin(time * 7)) * 0.19, sample.z);
    player.current!.rotation.y = sample.heading;
    player.current!.rotation.z = Math.sin(time * 7) * 0.055;
    sampleRoute(distance - 3.4, sample);
    enemy.current!.position.set(sample.x, 0.5 + Math.sin(time * 6 - 0.8) * 0.065, sample.z);
    enemy.current!.rotation.y = sample.heading;
  });
  return (
    <>
      <group ref={player}>
        <RoundedBox args={[0.76, 0.76, 0.76]} radius={0.15} smoothness={2} castShadow>
          <meshStandardMaterial color="#ffbf47" roughness={0.55} />
        </RoundedBox>
        {[-0.16, 0.16].map((x) => (
          <mesh key={x} position={[x, 0.09, 0.369]} scale={[1, 1.3, 0.55]}>
            <sphereGeometry args={[0.075, 8, 6]} />
            <meshBasicMaterial color="#151b2b" />
          </mesh>
        ))}
      </group>
      <group ref={enemy}>
        <mesh castShadow>
          <coneGeometry args={[0.43, 0.96, 16]} />
          <meshStandardMaterial color="#ff6b62" roughness={0.68} />
        </mesh>
        <mesh position={[0, -0.04, 0.24]} rotation={[-0.38, 0, 0]} scale={[1, 1, 0.45]}>
          <sphereGeometry args={[0.15, 12, 8]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, -0.01, 0.31]} scale={[1, 1, 0.4]}>
          <sphereGeometry args={[0.067, 8, 6]} />
          <meshBasicMaterial color="#151b2b" />
        </mesh>
      </group>
    </>
  );
}

function Scene({ moving, onContextLost }: Pick<SceneProps, 'moving' | 'onContextLost'>) {
  const timeline = useRef(0);
  const { camera, size, gl, invalidate } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (event: Event) => { event.preventDefault(); onContextLost(); };
    canvas.addEventListener('webglcontextlost', lost);
    return () => canvas.removeEventListener('webglcontextlost', lost);
  }, [gl, onContextLost]);
  useLayoutEffect(() => {
    if ('zoom' in camera) {
      // Reserve space for the fixed-size labels, including on narrow screens.
      camera.zoom = Math.min(size.width / 29, Math.max(1, size.height - 64) / 20.5);
      camera.updateProjectionMatrix();
    }
    invalidate();
  }, [camera, size, moving, invalidate]);
  useFrame((_, delta) => {
    if (moving) timeline.current += Math.min(delta, 0.05);
    // A gentle orbit keeps the maze legible; elevation is 55 degrees.
    const azimuth = 0.28 + Math.sin(timeline.current * 0.075) * 0.2;
    const radius = 26;
    const elevation = 55 * Math.PI / 180;
    camera.position.set(Math.sin(azimuth) * radius * Math.cos(elevation), radius * Math.sin(elevation), Math.cos(azimuth) * radius * Math.cos(elevation));
    camera.lookAt(0, 0, 0);
  }, -1);

  return (
    <>
      <color attach="background" args={['#080e1c']} />
      <ambientLight intensity={0.65} />
      <directionalLight position={[-7, 15, 8]} intensity={1.6} color="#eff5ff" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={13} shadow-camera-bottom={-13} shadow-camera-near={1} shadow-camera-far={40} shadow-normalBias={0.035} shadow-bias={-0.0001} shadow-radius={2} />
      <RoundedBox args={[mazeWidth + 0.8, 0.42, mazeDepth + 0.8]} position={[0, -0.24, 0]} radius={0.15} smoothness={1} receiveShadow>
        <meshStandardMaterial color="#101c33" roughness={0.9} />
      </RoundedBox>
      <MazeWalls />
      <Pickups tiles={coins} timeline={timeline} />
      <Pickups tiles={gems} gem timeline={timeline} />
      <Actors timeline={timeline} />
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <Bloom luminanceThreshold={1.2} luminanceSmoothing={0.1} intensity={0.3} mipmapBlur resolutionScale={0.5} />
      </EffectComposer>
    </>
  );
}

export default function MazeScene({ active, moving, onContextLost }: SceneProps) {
  return (
    <Canvas orthographic camera={{ position: [4, 22, 14], near: 0.1, far: 80, zoom: 16 }} dpr={[1, 1.5]} shadows={{ type: PCFSoftShadowMap }} frameloop={active && moving ? 'always' : 'demand'} gl={{ antialias: false, alpha: false, powerPreference: 'low-power' }} fallback={<span className="sr-only">Level 1 maze preview</span>}>
      <Scene moving={moving && active} onContextLost={onContextLost} />
    </Canvas>
  );
}
