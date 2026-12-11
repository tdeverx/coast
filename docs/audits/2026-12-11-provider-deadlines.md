# Provider deadline follow-up

A bounded isolated reproduction found an independent transport gap during the real-account import investigation: a native fetch implementation that ignored its abort signal kept a request pending beyond the configured 20 ms deadline and the independent 200 ms observation window. DNS used an abort race but retained its listener; headers relied entirely on native abort compliance.

Provider DNS and header waits now share an explicit abort race. An already-aborted caller does not dispatch; a response arriving after cancellation has its unused body cancelled. Queue pacing, TLS/Host pinning, SSRF address checks, authentication/status classification and the bounded body reader are unchanged. Targeted tests verify deadline settlement, service-lane release, the next request, late-body cancellation and caller cancellation. Type checking found zero errors/warnings.

This is not claimed as the cause of the observed dev import stall. The pending history page, exact list record, full import handler and current Vite dynamic import each completed in separate bounded checks, while the in-process continuation remained pending. Restarting Vite alone did not prove recovery. The next real-import acceptance uses the production build with a single worker and the same local dev database; previews remain separate from background execution. Trakt exports stay off and no live provider history is changed.

The combined PR remains a draft while real-account import acceptance is incomplete. Historical reports and their source pins are retained through this exact follow-up chain. No production deployment or merge is included.
