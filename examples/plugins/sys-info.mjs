// Example minimal plugin for antigravity-statusline.
// Copy to ~/.gemini/antigravity-cli/statusline-plugins/sys-info.mjs
// or add its path to `"plugins": [...]` in statusline.config.json, then place `"mem"` or `"envGuard"` in any row.
import os from 'node:os';

export default {
  id: 'sys-info',
  widgets: {
    // 1) Simple function widget: free RAM percentage, adapts cleanly to `fidelity`
    mem(ctx, { fidelity }) {
      const usedPct = Math.round(((os.totalmem() - os.freemem()) / os.totalmem()) * 100);
      return {
        text: fidelity === 'micro' ? `M${usedPct}%` : `RAM ${usedPct}%`,
        color: usedPct >= 85 ? 'danger' : usedPct >= 70 ? 'warn' : 'muted',
        urgency: usedPct >= 85 ? 'danger' : 'normal',
      };
    },
    // 2) Conditional badge example: stays silent normally, highlights only on `main`/`master`
    branchGuard(ctx) {
      if (ctx.vcs.branch === 'main' || ctx.vcs.branch === 'master') {
        return { text: 'MAIN', color: 'warn', urgency: 'warn' };
      }
      return null;
    },
  },
};
