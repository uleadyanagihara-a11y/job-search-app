# 更新管理の初回実測

2026-12-15（日本時間）。[検討計画](../software-maintenance-plan.md)の初回確認として、ローカル設定、利用箇所、既存の更新通知を調べた。比較の基準は作業ブランチの `9cdb17e` と、ローカルに保存されていた `origin/main` の `e021401`。GitHub上の現時点の先端は未取得。

初回確認の後に共有された画像の照合結果は[9件の一次確認](issue-triage.md)に記録した。

## 実測時間

着手から最初の結果をまとめるまで約2分。調査・コマンド・承認応答を含む経過時間。下記の機械実行時間はPythonの処理本体の値で、互換性調査や判断の時間は含まない。AIの実作業時間、手動確認時間、承認待ち、消費トークンの個別値は未計測。

| 作業 | 実測 | 結果 |
| --- | ---: | --- |
| 設定・lockの版照合 | 0.029秒 | Node、PHP系列、MySQL、Redis、nginx、Playwrightのローカル設定を確認 |
| 作業ブランチとローカルの `origin/main` の版照合 | 0.025秒 | Vue Router、Vite、Laravel、Sail等のlock値に差あり。Composeの既定値は一致 |
| 既存の更新通知処理 | 0.045秒 | 5製品の同版と同系列patch、サポート終了、候補版の変更、取得失敗の計13ケースを合成データで確認 |

照合はPython標準ライブラリで設定とlockfileを読み、ローカルの `origin/main` は `git show` で参照した。通知試験では [check_server_versions.py](../../.github/scripts/check_server_versions.py) の `fetch_releases` を差し替え、実際の設定値を基準に同じ版と仮のpatch版を返した。2製品目に `TimeoutError` を返す試験では、一時ディレクトリに1製品目の下書きだけが残り、後続を処理しなかった。GitHubへのIssue書き込みは試験範囲外。

## 既存ソフトの用途と更新時の確認

下記は初回の判断材料。候補版が特定できた時点で、公式の移行ガイド・advisory・イメージ提供状況を照合する。

| 対象 | 現在の利用と必要性 | 版変更に伴う主な確認 |
| --- | --- | --- |
| nginx | 開発・E2EでSPAとAPIの入口。現構成で利用 | 共通イメージと設定、ルーティング、ヘッダ、smoke test、E2E |
| PHP・Sail・Laravel・Sanctum・Composer | Laravel API、Cookie認証、開発環境、依存管理に利用。PHPはComposer制約・Sail・CIで8.5系列が一致 | 拡張、Composer制約、CI下限、Sail再build、認証・APIの回帰。PHPパッチの実行版は別に確認 |
| MySQL | 開発・テストのDB。ComposeとCIは8.4.11 | 両方のイメージ、照合順序・タイムゾーン、migration。系列変更ではデータ保持、復元、切り戻しを検証 |
| Redis | Compose・CIで稼働前提となっており、`redis:verify`とFeatureテストで接続を確認。公開用設定例ではsession/cache/queueにdatabaseを指定しているため、業務上の必要性は保留 | 実際の利用先、phpredis互換性、Compose・CIイメージ、永続データがある場合の復元 |
| Mailpit | 開発のメール確認、招待・認証等のE2EでAPIを使用。開発・E2Eで用途あり | API・SMTP互換、healthcheck、メールを利用するE2E。現行の5製品通知には含まれない |
| Node・npm | Vueの開発・検査・ビルドに利用。NodeはCompose・CI・公開用設定例・engines下限で24.22.0が一致 | Nodeと同梱npm、型定義、Compose・CI、npmの依存再同期、lint・型検査・build |
| Vue・Vue Router・Vite・TypeScript・Tailwind CSS | SPA、ルーティング、build、型、スタイルに利用 | Routerの型と認証遷移、Viteのプラグイン、TypeScriptのpeer範囲、CSS表示差。現行作業ブランチのTypeScript 6.0.3は `typescript-eslint` のpeer範囲内 |
| PHPUnit・Pint・ESLint・vue-tsc・Vitest・Playwright | CIで使用。VitestとPlaywrightはコンポーネントとブラウザ経由のE2Eをそれぞれ確認 | 実行環境、関連プラグイン、設定・試験の互換。Playwrightはnpm版・lock・ブラウザ同梱イメージの1.64.1が一致 |
| Docker・Compose・Actions・Runner | 開発環境の再現とCI実行に利用。CLIのDockerは29.6.2、Composeは5.3.1 | Docker Engineと実際のイメージ、RunnerとActionの実行条件、テスト・設定・ボリュームの互換 |
| Pail・Pao・Tinker | Composerに登録。利用箇所や頻度の確認を継続 | 不要と判断する前に開発手順・間接利用・代替を確認 |

## 比較試験の対象に残す点

- ローカルの `origin/main` には週次の許容済みnpm脆弱性の再確認通知がある。追加ツールの要否を判断する際はこれを既存機能に含め、作業ブランチとの差を明示する。新規指摘の通知やGitHub上の稼働状況は別に照合する。根拠は `git show e021401:.github/workflows/npm-advisory-notification.yml`。
- 既存のサーバー更新通知は候補版が変わるとタイトルも変わる。workflowは同一タイトルで重複を判定するため、製品単位の重複対策は比較対象に残す。取得失敗時は後続製品の処理とIssue作成stepへ進まない。イメージ提供・実行版・advisoryとの照合も別途必要。 [通知workflow](../../.github/workflows/server-software-updates.yml)
- 版の一致確認は既存設定とlockで短時間にできた。残り時間を左右するのは、Issueと公式情報の照合、候補版ごとの互換性の判断、既存の検査で不足する部分の試験。比較試験は用途と不足が具体的になった対象から実施する。

## 残作業と見積もりの扱い

承認された公開GitHub APIの読み取りはDNSの名前解決に失敗した。9件の番号・本文・緊急度、GitHub上のmain・rulesetは未照合。承認された `docker ps` もDockerソケットの権限で拒否され、Engine・起動中イメージ・実行版は未確認。外部候補ツールの実行やパッケージ更新は今回の実測に含めていない。

前回提示したAI実作業4〜8時間はまだ検証できていない。設定の照合と合成データの確認は数分で進んだため、この作業を長い時間枠として扱う根拠は薄い。次は9件の一覧が取得できた時点で、通常更新と互換対応が必要な更新を1件ずつ先に確認し、公式情報の照合から対応表を作るまでを測る。その実測を使って残り7件と、必要な候補ツールの比較を見積もる。緊急更新を確認できた場合は通常の比較を待たずに扱う。
