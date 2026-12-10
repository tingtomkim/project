import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack, type KeyframeTrack } from 'three';
import type { BodyPlan } from './SpeciesData';

export type ClipName = 'Idle' | 'Run' | 'Jump' | 'Fall' | 'Land' | 'Attack' | 'Hit';
/** 몸 전체(다리·꼬리)를 움직이는 기본 동작. Attack/Hit 은 목·머리만 움직이는 덧씌우기 동작 */
export const BASE_CLIPS: readonly ClipName[] = ['Idle', 'Run', 'Jump', 'Fall', 'Land'];
export const OVERLAY_CLIPS: readonly ClipName[] = ['Attack', 'Hit'];

type R = [number, number, number];
const _q = new Quaternion();
const _e = new Euler();

function rot(node: string, times: number[], rots: R[]): KeyframeTrack {
  const v: number[] = [];
  for (const r of rots) { _q.setFromEuler(_e.set(r[0], r[1], r[2])); v.push(_q.x, _q.y, _q.z, _q.w); }
  return new QuaternionKeyframeTrack(`${node}.quaternion`, times, v);
}
const rz = (node: string, times: number[], z: number[]) => rot(node, times, z.map(a => [0, 0, a] as R));
const ry = (node: string, times: number[], y: number[]) => rot(node, times, y.map(a => [0, a, 0] as R));
const posY = (node: string, times: number[], base: number, ys: number[]) =>
  new VectorKeyframeTrack(`${node}.position`, times, ys.flatMap(y => [0, base + y, 0]));

/** 절차적 공룡용 애니메이션 클립 (노드 이름으로 연결되므로 같은 종류 모델끼리 공유한다) */
export function buildClips(plan: BodyPlan, bodyY: number): AnimationClip[] {
  return plan === 'biped' ? bipedClips(bodyY) : quadClips(bodyY);
}

function overlayClips(): AnimationClip[] {
  const ta = [0, 0.1, 0.2, 0.36];
  const attack = new AnimationClip('Attack', 0.36, [
    rz('neck', ta, [0, 0.3, -0.35, 0]),
    rz('head', ta, [0, 0.25, -0.25, 0]),
    rz('jaw', ta, [0, -0.75, -0.05, 0]),
  ]);
  const th = [0, 0.08, 0.25, 0.42];
  const hit = new AnimationClip('Hit', 0.42, [
    rz('neck', th, [0, 0.55, 0.2, 0]),
    rot('head', th, [[0, 0, 0], [0.25, 0.2, 0.35], [-0.1, -0.15, 0.1], [0, 0, 0]]),
    rz('jaw', th, [0, -0.45, -0.1, 0]),
    ry('tail1', th, [0, 0.45, -0.2, 0]),
  ]);
  return [attack, hit];
}

function bipedClips(by: number): AnimationClip[] {
  const t = [0, 0.125, 0.25, 0.375, 0.5];
  const run = new AnimationClip('Run', 0.5, [
    rz('legBL', t, [0.75, 0.1, -0.7, -0.1, 0.75]),
    rz('legBR', t, [-0.7, -0.1, 0.75, 0.1, -0.7]),
    rz('shinBL', t, [-0.15, -0.25, -0.35, -1.25, -0.15]),
    rz('shinBR', t, [-0.35, -1.25, -0.15, -0.25, -0.35]),
    posY('body', t, by, [-0.06, 0.12, -0.06, 0.12, -0.06]),
    rz('body', t, [-0.1, -0.06, -0.1, -0.06, -0.1]),
    rot('tail1', t, [[0, 0.12, 0.04], [0, 0, -0.04], [0, -0.12, 0.04], [0, 0, -0.04], [0, 0.12, 0.04]]),
    ry('tail2', t, [0, 0.2, 0, -0.2, 0]),
    ry('tail3', t, [-0.15, 0, 0.25, 0, -0.15]),
    rz('armL', t, [0.4, 0, -0.3, 0, 0.4]),
    rz('armR', t, [-0.3, 0, 0.4, 0, -0.3]),
  ]);
  const ti = [0, 1, 2];
  const idle = new AnimationClip('Idle', 2, [
    posY('body', ti, by, [0, -0.04, 0]),
    rz('body', ti, [0, 0.03, 0]),
    ry('tail1', ti, [0.1, -0.1, 0.1]),
    ry('tail2', ti, [-0.1, 0.12, -0.1]),
    ry('tail3', ti, [0.15, -0.15, 0.15]),
    rz('armL', ti, [0, 0.2, 0]),
    rz('armR', ti, [0.1, -0.1, 0.1]),
  ]);
  const tj = [0, 0.3];
  const jump = new AnimationClip('Jump', 0.3, [
    rz('legBL', tj, [0.6, 0.7]), rz('legBR', tj, [0.35, 0.45]),
    rz('shinBL', tj, [-1.1, -1.2]), rz('shinBR', tj, [-0.9, -1.0]),
    rz('body', tj, [0.12, 0.15]), posY('body', tj, by, [0, 0]),
    rz('tail1', tj, [0.2, 0.25]), rz('tail2', tj, [0.15, 0.2]), rz('tail3', tj, [0.1, 0.15]),
    rz('armL', tj, [-0.7, -0.8]), rz('armR', tj, [-0.6, -0.7]),
  ]);
  const fall = new AnimationClip('Fall', 0.3, [
    rz('legBL', tj, [0.25, 0.3]), rz('legBR', tj, [0.1, 0.15]),
    rz('shinBL', tj, [-0.35, -0.4]), rz('shinBR', tj, [-0.3, -0.35]),
    rz('body', tj, [-0.12, -0.15]), posY('body', tj, by, [0, 0]),
    rz('tail1', tj, [-0.1, -0.12]), rz('tail2', tj, [-0.05, -0.1]), rz('tail3', tj, [0.05, 0]),
    rz('armL', tj, [0.9, 1.0]), rz('armR', tj, [0.8, 0.9]),
  ]);
  const tl = [0, 0.1, 0.25];
  const land = new AnimationClip('Land', 0.25, [
    posY('body', tl, by, [-0.32, -0.12, 0]),
    rz('body', tl, [-0.15, -0.05, 0]),
    rz('legBL', tl, [0.5, 0.2, 0]), rz('legBR', tl, [0.5, 0.2, 0]),
    rz('shinBL', tl, [-1.0, -0.4, 0]), rz('shinBR', tl, [-1.0, -0.4, 0]),
    rz('tail1', tl, [-0.2, 0.05, 0]), rz('tail2', tl, [-0.15, 0.05, 0]),
  ]);
  return [idle, run, jump, fall, land, ...overlayClips()];
}

function quadClips(by: number): AnimationClip[] {
  const t = [0, 0.1125, 0.225, 0.3375, 0.45];
  const a = [0.55, 0, -0.55, 0, 0.55], b = [-0.55, 0, 0.55, 0, -0.55];
  const sa = [-0.1, -0.15, -0.2, -0.9, -0.1], sb = [-0.2, -0.9, -0.1, -0.15, -0.2];
  const run = new AnimationClip('Run', 0.45, [
    rz('legFL', t, a), rz('legBR', t, a), rz('legFR', t, b), rz('legBL', t, b),
    rz('shinFL', t, sa), rz('shinBR', t, sa), rz('shinFR', t, sb), rz('shinBL', t, sb),
    posY('body', t, by, [0, 0.1, 0, 0.1, 0]),
    rz('body', t, [0.03, -0.03, 0.03, -0.03, 0.03]),
    ry('tail1', t, [0.12, 0, -0.12, 0, 0.12]),
    ry('tail2', t, [0, 0.18, 0, -0.18, 0]),
    ry('tail3', t, [-0.15, 0, 0.2, 0, -0.15]),
  ]);
  const ti = [0, 1.2, 2.4];
  const idle = new AnimationClip('Idle', 2.4, [
    posY('body', ti, by, [0, -0.03, 0]),
    ry('tail1', ti, [0.12, -0.12, 0.12]),
    ry('tail2', ti, [-0.1, 0.12, -0.1]),
    ry('tail3', ti, [0.15, -0.15, 0.15]),
    rz('legFL', ti, [0, 0.04, 0]),
  ]);
  const tj = [0, 0.3];
  const jump = new AnimationClip('Jump', 0.3, [
    rz('legFL', tj, [0.7, 0.75]), rz('legFR', tj, [0.6, 0.65]),
    rz('legBL', tj, [-0.6, -0.65]), rz('legBR', tj, [-0.5, -0.55]),
    rz('shinFL', tj, [-0.8, -0.9]), rz('shinFR', tj, [-0.7, -0.8]),
    rz('body', tj, [0.12, 0.14]), posY('body', tj, by, [0, 0]),
    rz('tail1', tj, [0.2, 0.22]), rz('tail2', tj, [0.15, 0.18]), rz('tail3', tj, [0.1, 0.12]),
  ]);
  const fall = new AnimationClip('Fall', 0.3, [
    rz('legFL', tj, [-0.2, -0.25]), rz('legFR', tj, [-0.15, -0.2]),
    rz('legBL', tj, [0.3, 0.35]), rz('legBR', tj, [0.25, 0.3]),
    rz('body', tj, [-0.1, -0.12]), posY('body', tj, by, [0, 0]),
    rz('tail1', tj, [-0.1, -0.12]),
  ]);
  const tl = [0, 0.1, 0.25];
  const land = new AnimationClip('Land', 0.25, [
    posY('body', tl, by, [-0.22, -0.08, 0]),
    rz('shinFL', tl, [-0.6, -0.2, 0]), rz('shinFR', tl, [-0.6, -0.2, 0]),
    rz('shinBL', tl, [-0.6, -0.2, 0]), rz('shinBR', tl, [-0.6, -0.2, 0]),
    rz('tail1', tl, [-0.15, 0.05, 0]),
  ]);
  return [idle, run, jump, fall, land, ...overlayClips()];
}

/** GLB 클립 이름을 게임 동작 이름으로 맞춘다 (예: "Armature|Running" → Run) */
export function matchClipName(name: string): ClipName | null {
  const n = name.toLowerCase();
  if (/idle|stand|breath/.test(n)) return 'Idle';
  if (/run|gallop|sprint|walk/.test(n)) return 'Run';
  if (/jump|leap/.test(n)) return 'Jump';
  if (/fall|air/.test(n)) return 'Fall';
  if (/land/.test(n)) return 'Land';
  if (/attack|bite|roar/.test(n)) return 'Attack';
  if (/hit|hurt|damage/.test(n)) return 'Hit';
  return null;
}
