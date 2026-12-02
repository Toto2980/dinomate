import test from 'node:test';
import assert from 'node:assert/strict';
import { actor, canMixed, currentExercise, dailyCount, initialState, operationStats, practiceLevel, transition } from '../src/state.ts';
import type { Action, Attempt, State } from '../src/state.ts';
import { decodeProgress } from '../src/storage.ts';
import { diagnostic, factorDiagnostic, generate } from '../src/content.ts';

const today = new Date(2026, 11, 2);
const apply = (s: State, a: Action) => transition(s, a, s.revision, today);
const named = () => apply(initialState(), { type: 'name', name: 'Cobre' });
const begin = (s: State, lesson: string, mode: 'solo' | 'together' = 'solo') => apply(s, { type: 'start', lesson, mode });
function finish(s: State) {
  while (s.active) s = apply(s, { type: 'skip' });
  return s;
}

test('migrates an in-flight v1 lesson once without inferring lessons from skipped or adult turns', () => {
  const started = begin(named(), 'L1', 'together');
  const wrong = apply(started, { type: 'answer', value: (currentExercise(started)!.answer + 1) % 21 });
  const legacy = { ...wrong, schema: 1, content: 1, diagnosticDone: true,
    exploration: null, completions: [{id:'legacy', lesson:'L4', day:'2026-12-01'}] };
  const state = decodeProgress(legacy);
  assert.equal(state.schema, 2);
  assert.equal(state.name, 'Cobre');
  assert.equal(state.revision, wrong.revision);
  for (const field of ['active','attempts','review','completions'] as const) assert.deepEqual(state[field],legacy[field]);
  assert.equal(state.diagnosticDone, true);
  assert.equal(state.factorDiagnosticDone, false);
  assert.deepEqual(state.introducedSkills,[wrong.attempts[0].exercise.skill]);
  assert.equal(decodeProgress(state), state);
  assert.throws(() => decodeProgress({...legacy, schema:3}));
});

test('the supplemental exploration is independently pausable, skippable and outside the cap', () => {
  const classic = apply(named(), {type:'explore'});
  const classicPaused = apply(apply(classic,{type:'skip'}), {type:'pause'});
  const factor = apply(classicPaused, {type:'explore-factors'});
  assert.equal(factor.active!.id, 'explore-factors');
  assert.equal(factor.active!.exercises.length, factorDiagnostic.length);
  const paused = apply(apply(factor,{type:'skip'}), {type:'pause'});
  const classicAgain = apply(paused,{type:'explore'});
  assert.equal(classicAgain.active!.exercises[1].id, diagnostic[1].id);
  const resumed = apply(apply(classicAgain,{type:'pause'}),{type:'explore-factors'});
  assert.equal(resumed.active!.index, 1);
  const done = finish(resumed);
  assert.equal(done.diagnosticDone,false);
  assert.equal(done.factorDiagnosticDone,true);
  assert.equal(dailyCount(done,today),0);
  assert.equal(canMixed(done),false);
  assert.equal(apply(done,{type:'explore-factors'}),done);
});

test('new lessons keep concrete-to-story order despite unrelated queued mistakes', () => {
  const classic = begin(named(),'L1');
  const wrong = apply(classic,{type:'answer',value:(currentExercise(classic)!.answer+1)%21});
  const multiplication = begin(apply(wrong,{type:'end'}),'M1','together');
  assert.deepEqual(multiplication.active!.exercises.map(ex => ex.factor?.stage),['build','visual','symbol','story','review']);
  assert.equal(actor(multiplication),'child');
  const next = apply(multiplication,{type:'skip'});
  assert.equal(actor(next),'adult');
});

test('mixed lesson includes only previously introduced operations and rotates all four', () => {
  let s = named();
  assert.equal(begin(s,'MIX'),s);
  for (const id of ['M1','V1','L4','L1']) {
    s = apply(begin(s,id),{type:'end'});
    const mixed = begin(s,'MIX');
    const ops = mixed.active!.exercises.map(x => x.operator);
    if (id==='M1') assert.deepEqual(new Set(ops), new Set(['×']));
    if (id==='L1') assert.deepEqual(new Set(ops),new Set(['+','-','×','÷']));
  }
});

test('guided solution offers a fresh equivalent once in the same turn and records distinct attempts', () => {
  const m = begin(named(),'M1','together');
  const source = currentExercise(m)!;
  const wrong: Action = {type:'answer',value:(source.answer+1)%101};
  const tried = apply(apply(apply(m,wrong),wrong),wrong);
  const guided = apply(tried,{type:'solve'});
  assert.equal(guided.active?.offerEquivalent,true);
  const similar = apply(guided,{type:'equivalent'});
  const item = currentExercise(similar)!;
  assert.equal(item.skill,source.skill);
  assert.notDeepEqual([item.a,item.b], [source.a,source.b]);
  assert.equal(actor(similar),'child');
  const solved = apply(similar,{type:'answer',value:item.answer});
  assert.equal(solved.active?.step,'solved');
  assert.equal(solved.active?.offerEquivalent,false);
  assert.equal(new Set(solved.attempts.map(a=>a.id)).size,solved.attempts.length);
  assert.equal(actor(apply(solved,{type:'next'})),'adult');
});

test('adaptation increases and lowers the operand tier for only the skill practiced', () => {
  const s = begin(named(),'M1');
  const solved = apply(s,{type:'answer',value:currentExercise(s)!.answer});
  const base = solved.attempts[0];
  const make = (level:0|1|2, correct:boolean, i:number):Attempt => ({
    ...base,exercise:generate('MUL-01',i,undefined,'symbol',level),correct,
  });
  const low = Array.from({length:5}, (_,i)=>make(0,true,i));
  const medium = Array.from({length:5}, (_,i)=>make(1,true,i+5));
  assert.equal(practiceLevel(low,'MUL-01'),1);
  assert.equal(practiceLevel([...low,...medium],'MUL-01'),2);
  assert.equal(practiceLevel([...low,...medium,make(2,false,10),make(2,true,11),make(2,false,12)],'MUL-01'),1);
  assert.equal(practiceLevel([...low,...medium],'DIV-01'),0);
  assert.equal(practiceLevel(low.map(a=>({...a,actor:'adult'})),'MUL-01'),0);
});

test('operation statistics distinguish conceptual and symbolic independent solutions and assisted completions', () => {
  const run = begin(named(),'M1');
  const step = apply(run,{type:'answer',value:currentExercise(run)!.answer});
  const first = step.attempts[0];
  const at = (i:number, stage:'symbol'|'build', assisted=false, correct=true):Attempt => {
    const x = generate('MUL-01', i, undefined, stage, 0);
    return {...first,id:'a'+i,exercise:{...x,id:'e'+i},assisted,correct};
  };
  const attempts = [at(0,'build'),at(1,'symbol'),at(2,'symbol'),at(3,'build'),at(4,'symbol'),at(5,'build',true),
    at(6,'build',false,false), {...at(7,'symbol'),actor:'adult' as const},{...at(8,'build'),exploration:true}];
  const entries = operationStats({...run,attempts});
  const mul = entries.find(entry=>entry.operation==='multiply')!;
  assert.equal(entries.length,4);
  assert.equal(mul.independent,5);
  assert.equal(mul.assisted,1);
  assert.equal(mul.conceptual,2);
  assert.equal(mul.symbolic,3);
  assert.equal(mul.errors['MUL-01'],1);
  assert.deepEqual(mul.acquired,['MUL-01']);
});
