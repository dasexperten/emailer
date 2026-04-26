# skills/

This folder is a placeholder. It will become a git submodule pointing at
`github.com/dasexperten/my-skills` once that repository is created.

Activation steps (run once `my-skills` exists):

```bash
rm -rf skills
git submodule add https://github.com/dasexperten/my-skills.git skills
git commit -m "Wire my-skills submodule"
```

Until then, `SkillsBridge.gs` returns a mock response so the rest of the
pipeline (compose -> doc -> drive -> send) can be exercised end-to-end.
