const fs = require('fs');
const vm = require('vm');
const src = fs.readFileSync(__dirname + '/index.html', 'utf8');
const m = src.match(/\/\/ CORE START([\s\S]*?)\/\/ CORE END/);
if (!m) { console.error('core markers not found'); process.exit(1); }
const ctx = { JSON, Math, String };
vm.createContext(ctx);
vm.runInContext(m[1], ctx);

let pass = 0, fail = 0;
function eq(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++; else { fail++; console.log('FAIL', name, '\n  got ', JSON.stringify(got), '\n  want', JSON.stringify(want)); }
}
function truthy(name, v) { eq(name, !!v, true); }

const idea = { name: 'Study buddy', audience: 'Students aged 13 to 17', goal: '5,000 sign-ups', platform: 'web app' };

// validation
eq('valid idea', ctx.validateIdea(idea), '');
eq('missing name', ctx.validateIdea({ ...idea, name: ' ' }), 'Name the product.');
eq('missing audience', ctx.validateIdea({ ...idea, audience: '' }), 'Say who it is for.');
eq('missing goal', ctx.validateIdea({ ...idea, goal: '' }), 'State the goal.');
eq('null idea', ctx.validateIdea(null), 'Name the product.');

// plan shape
let plan = ctx.buildPlan(idea);
eq('four stages in order', plan.stages.map(s => s.id), ['plan', 'design', 'build', 'market']);
eq('every stage has 3 deliverables and 3 checks', plan.stages.every(s => s.deliverables.length === 3 && s.checks.length === 3), true);
truthy('deliverables use the idea', plan.stages[0].deliverables[0].indexOf('Students aged 13 to 17') > -1);
truthy('goal flows into marketing', plan.stages[3].deliverables[2].indexOf('5,000 sign-ups') > -1);
eq('all checks start pending', plan.stages.every(s => s.checks.every(c => c.state === 'pending')), true);

// gating
eq('planning is ready', ctx.stageStatus(plan, 'plan'), 'ready');
eq('design is blocked', ctx.stageStatus(plan, 'design'), 'blocked');
let r = ctx.setCheck(plan, 'design', 0, 'pass', '');
truthy('blocked stage cannot be reviewed', r.error && r.error.indexOf('Approve Planning') === 0);
r = ctx.setCheck(plan, 'plan', 0, 'fail', '');
eq('fail needs a reason', r.error, 'Say why it failed so the agent can fix it.');
r = ctx.setCheck(plan, 'plan', 9, 'pass', '');
eq('unknown check', r.error, 'Unknown check.');
r = ctx.setCheck(plan, 'nope', 0, 'pass', '');
eq('unknown stage', r.error, 'Unknown stage.');
r = ctx.setCheck(plan, 'plan', 0, 'maybe', '');
eq('unknown state', r.error, 'Unknown state.');

// reviewing
r = ctx.setCheck(plan, 'plan', 0, 'pass', '');
eq('original plan not mutated', plan.stages[0].checks[0].state, 'pending');
let p1 = r.plan;
eq('one pass is in review', ctx.stageStatus(p1, 'plan'), 'in review');
p1 = ctx.setCheck(p1, 'plan', 1, 'pass', '').plan;
p1 = ctx.setCheck(p1, 'plan', 2, 'pass', '').plan;
eq('all pass is approved', ctx.stageStatus(p1, 'plan'), 'approved');
eq('design unlocks', ctx.stageStatus(p1, 'design'), 'ready');
eq('build still blocked', ctx.stageStatus(p1, 'build'), 'blocked');

// rejection and rework brief
let p2 = ctx.setCheck(p1, 'design', 0, 'fail', 'Onboarding takes five screens').plan;
eq('fail means rejected', ctx.stageStatus(p2, 'design'), 'rejected');
const brief = ctx.briefFor(p2, 'design');
truthy('rework brief includes the reason', brief.indexOf('Rework needed') > -1 && brief.indexOf('Onboarding takes five screens') > -1);
truthy('brief names the agent and product', brief.indexOf('Designer agent') > -1 && brief.indexOf('"Study buddy"') > -1);
truthy('brief builds on the previous stage', brief.indexOf('approved output of the Planner agent') > -1);
truthy('first brief has no predecessor', ctx.briefFor(plan, 'plan').indexOf('approved output') === -1);
eq('brief for unknown stage', ctx.briefFor(plan, 'zzz'), '');
let p3 = ctx.setCheck(p2, 'design', 0, 'pending', '').plan;
eq('reset clears the reason', p3.stages[1].checks[0].reason, '');
eq('reset returns to ready', ctx.stageStatus(p3, 'design'), 'ready');
eq('a rejected stage blocks the next', ctx.stageStatus(p2, 'build'), 'blocked');

// launch gate and readiness
let g = ctx.launchGate(plan);
eq('gate closed at the start', g.open, false);
eq('four blockers at the start', g.blockers.length, 4);
eq('readiness at start', ctx.readiness(plan), { approved: 0, stages: 4, checksPassed: 0, checks: 12, percent: 0 });
let full = plan;
['plan', 'design', 'build', 'market'].forEach(id => { for (let n = 0; n < 3; n++) full = ctx.setCheck(full, id, n, 'pass', '').plan; });
g = ctx.launchGate(full);
eq('gate opens when everything is approved', g.open, true);
eq('no blockers', g.blockers, []);
eq('readiness at the end', ctx.readiness(full), { approved: 4, stages: 4, checksPassed: 12, checks: 12, percent: 100 });
const partial = ctx.setCheck(p1, 'design', 0, 'pass', '').plan;
eq('readiness midway', ctx.readiness(partial).checksPassed, 4);
truthy('gate names what blocks it', ctx.launchGate(partial).blockers.some(b => b.indexOf('Design is in review') === 0));
let reopened = ctx.setCheck(full, 'plan', 0, 'fail', 'Scope too wide').plan;
eq('failing an early check closes the gate again', ctx.launchGate(reopened).open, false);
eq('and re-blocks later stages', ctx.stageStatus(reopened, 'market'), 'blocked');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
