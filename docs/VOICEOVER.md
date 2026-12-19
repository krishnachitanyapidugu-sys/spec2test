# Spec2Test: demo voice-over

## v2 additions: the story (generate with the same ElevenLabs voice, Roger)

**Clip A: `vo-intro.mp3`** (opens the video, about 30s)

> AI has changed how software gets built. Teams are shipping more code than ever before. But much of it is never properly tested. Developers move fast and skip the checks. And in many teams, QA is stretched thin, or missing completely. So we built Spec2Test. It's an agent that lives where product teams already work: Jira and Bitbucket. It turns every story's acceptance criteria into real tests, and takes on around forty percent of the QA work in just a few clicks. Here's how it works.

**Clip B: `vo-outro.mp3`** (replaces the old closing lines, about 20s)

> Spec2Test: from acceptance criteria, to tests, to a merge gate, right inside Jira and Bitbucket. Our goal is simple. Make testing easy, even fun, so anyone, even a vibe coder, can ship software the world can rely on. Thanks for watching.

The original recording is kept up to "...still has a test stopping it from coming back." The intro goes before it and the outro after it.

---

Read at an easy pace: about 2 minutes 40 seconds in total. Each block is one scene. The shot files are in `demo/shots/`.
Tip: record each block as its own take (one file per scene, named `vo-01.mp3`, `vo-02.mp3` and so on). That makes the edit much easier.

---

**Scene 1: the problem** (about 15s). Shot: `01-pr-gate-red.jpg`

> Every Jira story has acceptance criteria. But nobody checks that the code actually meets them. Here's a pull request for "Clear the whole cart", and Spec2Test has already blocked it: zero of three criteria have a test.

**Scene 2: the story** (about 15s). Shots: `02-story.jpg`, then `03-panel-0of3.jpg`

> This is the story in Jira. Three acceptance criteria. Spec2Test reads them straight from the description and shows them in this panel, one row per criterion. Right now, each one says "no test".

**Scene 3: ask the agent** (about 15s). Shots: `04-rovo-agent.jpg`, then `05-ask.jpg`

> So I open Rovo, pick the Spec2Test agent, and ask it to write the missing acceptance tests for SHOP-8.

**Scene 4: the plan and the tests** (about 25s). Shots: `06-plan.jpg`, then `07-test-code.jpg`

> It reads the criteria and the pull request's code, then picks the right kind of test for each one. A unit test for the cart logic, an API test for the endpoint, and a browser test for the button. Every test is tagged with the story key and the criterion it proves. That tag is how coverage gets tracked.

**Scene 5: you stay in control** (about 20s). Shots: `08-confirm-question.jpg`, then `09-review-card.jpg`, then `10-committed.jpg`

> Nothing is written to your repo until you say so. I approve, Rovo shows exactly which files will be committed, and I confirm. The three test files land on the pull request's branch.

**Scene 6: the gate goes green** (about 20s). Shots: `11-pipeline-running.jpg`, then `12-pr-gate-green.jpg`

> Bitbucket Pipelines runs the tests. When they finish, the Spec2Test merge gate reads the results per criterion and sets the build status. Three of three acceptance criteria passing, so the pull request is clear to merge.

**Scene 7: back in Jira** (about 15s). Shot: `13-panel-3of3.jpg`

> And back in Jira, the same story now shows every criterion as passing, with a link to the pipeline that proved it. Product owners can see this without opening any code.

**Scene 8: catching bad criteria early** (about 15s). Shot: `14-vague-warning.jpg`

> Spec2Test also catches criteria that can't be tested. "Loads fast" and "handled gracefully" get flagged before anyone writes code, so the story gets fixed first.

**Scene 9: bugs stay fixed** (about 12s). Shot: `15-linked-bugs.jpg`

> Bugs linked to a story show up here too, so you can see whether a bug that was fixed still has a test stopping it from coming back.

**Scene 10: close** (about 15s). End card: logo, the line "Acceptance criteria → tests → merge gate", and the GitHub link

> Spec2Test: from acceptance criteria to tests to a merge gate, inside Jira and Bitbucket. Built on Forge and Rovo. Thanks for watching.

---

## Recording notes

- Use a quiet room. Hold the phone or mic about 20 cm away. Export as MP3 or WAV.
- Leave about 1 second of silence at the start and end of each take.
- Say "SHOP-8" as "shop eight".
- If you use AI voice (for example ElevenLabs), paste each block in as its own clip.
