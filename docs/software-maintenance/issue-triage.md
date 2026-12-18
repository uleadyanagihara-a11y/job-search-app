# サーバーソフト更新Issue 9件の一次確認

2026-12-15（日本時間）。ユーザー共有のGitHub一覧画像のタイトル、番号、候補版を、作業ブランチ `9cdb17e` とローカルに保存された `origin/main` の `e021401` に照合。設定上の現在版は5製品とも画像の表示と一致する。PHPの8.5.12はCIで検査する下限値。起動中の実装バージョンは未確認。

## 公式情報の照合結果

2026-12-15 11:23〜11:28（日本時間）に Claude Code で照合した。Codex の環境ではネットワークと Docker が使えず未照合だった項目（[Codex の権限](../development.md#10-codex-のレビューと権限)）。
Issue 本文は `gh issue view`、各製品の advisory・リリースノートは公式ページ、イメージの提供は `docker manifest inspect`、実行版は Sail のイメージで確認した。

**5 製品とも、Issue の候補版にセキュリティ修正が含まれる。** ただし対象は開発・CI だけで、本番は無い（M6 未着手）。外部から悪用された形跡や、本番データへの到達経路は確認していないため、P0（作業を止めて即時対応）とはしない。全件 P1 とし、下表の順に通常の更新工程で扱う。

| 順序 | 対象 | 更新先（推奨） | 根拠 | この構成での影響 |
| --- | --- | --- | --- | --- |
| 1 | nginx #71 | **1.30.9**（安定系列）。Issue の 1.28.3 は採らない | 1.28 系は 2026-04-14 にサポート終了。1.28.0 に当たる advisory は約 40 件あり、1.28.3 で直るのは 7 件だけ。修正のあるものはすべて 1.30.9 で直る。Issue は「1.30.6」と書いているが、nginx.org の安定版は 1.30.9（endoflife.date の遅れ） | 設定（[default.conf](../../docker/nginx/default.conf)）は HTTP/1.1・TLS なし・`alias`/`try_files`/`rewrite` なし。当たるのは core の request body の UAF（CVE-2026-137663）と `resolver` の UAF（CVE-2026-123634。応答元は Docker 内部 DNS）。系列の変更なので smoke test と E2E を通す |
| 2 | Node.js #89（#80・#72 は統合） | **24.24.0** | 24.22.1・24.22.3・24.24.0 がセキュリティリリース（High を含む。HTTP/2・TLS・zlib 等）。24.24.0 がすべてを含む。24.23.0 は semver-minor の追加あり | Node は Vite の dev server・テスト・build にだけ使う。Vite は Compose 内部の expose で、TLS/HTTP/2 server は立てていない。24.23.0 の変更（stream・WebCrypto・CONNECT の扱い）は lint・型検査・Vitest・build・E2E で確認する |
| 3 | PHP #76 | **8.5.13** | セキュリティリリース。Core・Session・Standard・Phar・DOM・SOAP・URI・FPM・CGI 等で 18 件 | 実行版は Sail イメージ（`sail-8.5/app:latest`、2026-11-11 build）で **8.5.12**。`artisan serve`（組み込み server）なので FPM・CGI の 4 件は当たらない。Sail の再 build で 8.5.13 が入るかは apt の提供次第で未確認。`PHP_MIN_VERSION` も上げる |
| 4 | Redis #90（#81・#73 は統合） | **8.10.5** | 8.10.1〜8.10.3・8.10.5 のラベルは `SECURITY`（ACL の取り消し後も default ユーザーで実行される等）。GitHub の比較で 8.10.5 が 8.10.3・8.10.4 を含むことを確認（behind_by=0） | 8.10.4 で listpack の符号化の非互換（8.8.0〜8.10.3）が直っている。`sail-redis` volume の既存データは開発用なので、問題が出たら作り直せる |
| 5 | MySQL #70 | **8.4.13**（8.4.13.1 の内容は未確認） | 8.4.12 は docker イメージだけの Oracle CSPU（2026-08）。8.4.13 の Security Notes は 3 件（SHA-2 認証の RSA 公開鍵の扱い等。CVE 番号なし）。非互換の変更なし | 8.4 系列内の更新。`sail-mysql` volume は更新前に dump を取る。8.4.13.1（2026-11-24）が出ているので、着手時にどちらにするか決める |

イメージはすべて提供済み（`nginx:1.30.9-alpine`・`node:24.24.0-bookworm-slim`・`redis:8.10.5-alpine`・`mysql:8.4.13`・`mysql:8.4.13.1`）。

**変える場所**: nginx・Redis・MySQL は `compose.yaml` の既定値（nginx は 2 か所）、`.env.example`、CI（Redis・MySQL）。Node は `compose.yaml`・`.env.example`・CI の `node-version` 2 か所（engines は 24.24.0 を許容済み）。PHP は CI の `PHP_MIN_VERSION` と Sail の再 build。

**PR の分け方（案）**: Vue Router の教訓（[振り返り](../development-retrospectives.md)）から、互換確認の範囲が違うものは分ける。
① nginx（系列の変更。smoke test・E2E）、② Redis・MySQL（イメージの差し替えだけ。Laravel テスト）、③ Node（frontend の検査一式）、④ PHP（Sail の再 build）。統合する #80・#72・#81・#73 は、代表 Issue へのリンクを書いて close する。

**通知処理で見つかった不足**（§8 の評価に追加）: nginx の Issue は同じ系列の最新版（1.28.3）を候補にし、サポート終了の系列から移る先の最新版を出していない（Issue には 1.30.6 とあるが実際は 1.30.9）。サポート終了の系列では、移行先の系列の最新版を候補にする必要がある。

## Codex による一次確認（参考）

以下は公式情報を照合する前の記録。判断は上の表を優先する。

### 対応単位と優先順位

9件は5製品に整理できる。同一開始版のNode.jsとRedisにはそれぞれ3件の通知があり、候補版ごとのIssueを個別に実装する必要性は低い。最新の通知を代表として調べ、過去4件の修正内容が選択する版に含まれるかを確認し、履歴を関連付ける方針案とする。

| 順序 | 対象 | 画像の表示 | 一次判断 |
| --- | --- | --- | --- |
| 1 | nginx [#71](https://github.com/uleadyanagihara-a11y/job-search-app/issues/71) | `1.28.0 → 1.28.3`、1.28のサポート終了表示 | 優先確認。公式の対象系列と修正版を確認し、安定系列でサポートが続く移行先を比較。1.28.3は通知に載った候補として扱う |
| 同時確認 | PHP [#76](https://github.com/uleadyanagihara-a11y/job-search-app/issues/76) | `8.5.12 → 8.5.13` | PHP 8.5系列の修正内容と対象範囲を照合し、Sailの実行版を確認する |
| 同時確認 | Node.js [#89](https://github.com/uleadyanagihara-a11y/job-search-app/issues/89)、[#80](https://github.com/uleadyanagihara-a11y/job-search-app/issues/80)、[#72](https://github.com/uleadyanagihara-a11y/job-search-app/issues/72) | `24.22.0 → 24.24.0`、過去候補 `24.23.0`・`24.22.3` | #89を代表候補とし、旧候補の修正内容、イメージ、同梱npmを照合する |
| 同時確認 | Redis [#90](https://github.com/uleadyanagihara-a11y/job-search-app/issues/90)、[#81](https://github.com/uleadyanagihara-a11y/job-search-app/issues/81)、[#73](https://github.com/uleadyanagihara-a11y/job-search-app/issues/73) | `8.10.0 → 8.10.5`、過去候補 `8.10.4`・`8.10.3` | #90を代表候補とし、旧候補の修正内容とイメージを照合。業務での利用要否は開発・CIの接続テストとは別に確認する |
| 同時確認 | MySQL [#70](https://github.com/uleadyanagihara-a11y/job-search-app/issues/70) | `8.4.11 → 8.4.13` | 8.4系列内での修正内容、データ保持と復元を確認する |

この順序は一次確認の着手順。各Issueのセキュリティ上の緊急度は、公式advisoryの影響範囲と実際の利用状況で判定する。画像ではCVE/GHSAや本文を確認できない。重大な修正が確認できた製品は先行して扱う。

### 更新時の変更箇所と検証

| 対象 | 必要性と設定の変更候補 | 確認するテスト・切り戻し |
| --- | --- | --- |
| nginx | 開発とE2EでSPA/APIを振り分ける。Composeの通常用・E2E用の2箇所と公開用設定例を揃える。系列を変更する場合は既存設定の互換性とAlpineイメージの提供を確認 | 設定構文、SPA/APIの振り分け、Cookieとヘッダのsmoke test、Playwright。旧イメージと旧設定を揃えて戻せることを確認 |
| PHP | Laravelの実行基盤。8.5内の更新ならCI下限を見直し、Sailを再build。ComposerのPHP制約は現状 `^8.5`。下限の設定変更とSailで動くPHPの更新を両方確認 | PHP本体と拡張（pdo_mysql、phpredis等）の実行版、Composerの実行要件、Laravelテスト、E2E。旧イメージの利用可否を確認 |
| Node.js | SPAの開発・検査・buildに必要。ComposeのNodeイメージ、公開用設定例、CIの `node-version` 2箇所を揃える。現状のenginesは24.24.0を許容し、下限を新パッチ水準と揃えるかを決める。同梱npmと `packageManager`、`@types/node` の互換を確認 | npmの依存同期、audit、lint、型検査、Vitest、build、E2E。旧イメージに戻す場合はCI・設定例・npmの設定も揃える |
| Redis | Compose・CIで使用し、`RedisVerificationTest`で実接続を検査。公開用設定例のsession/cache/queueはdatabase。設定値を変更する場合はCompose・公開用設定例・CIのイメージを揃える | phpredis互換、接続・読み書き・TTL、利用する機能の回帰。永続データを使用する環境ではデータ形式と復元も確認 |
| MySQL | 開発・テストのDB。Compose・公開用設定例・CIのイメージを揃え、照合順序・タイムゾーンを維持 | LaravelのDBテスト、E2E、隔離DBで更新前後のデータ保持と復元。旧イメージが更新後のデータを読めるかは公式条件で確認し、切り戻しは検証済みのバックアップを前提にする |

参照設定とテスト。 [Compose](../../compose.yaml)・[CI](../../.github/workflows/ci.yml)・[開発手順](../development.md)・[nginx smoke test](../../docker/nginx/smoke-test.sh)・[Redis検証](../../tests/Feature/RedisVerificationTest.php)・[MySQL CRUD検証](../../tests/Feature/DatabaseCrudTest.php)

## 実測と残作業

- 画像受領後、およそ1分で9件のタイトルを照合し、5製品の対応単位とローカル設定の変更箇所を確認した。通知スクリプトの情報源を画像の値に差し替えた9件の再現と、ローカル2参照の版照合はPython処理本体で0.050秒。候補版が変わるたびにタイトルも変わることを確認した。
- 比較用にローカルの過去PRも確認した。通常更新の#85ではSail `1.71.0 → 1.72.0` とPHPUnit `13.4.8 → 13.5.2` の更新で、変更ファイルは `composer.lock` のみだったが、本番依存21件の版も変わった。互換対応が必要だった#82/#88ではVue Router `5.5.0 → 5.7.0` に対し、ログイン画面とテスト2件を変更した。依存更新の見積もりは変更ファイル数だけで判断せず、lockの波及と関連テストを確認する。 [開発の振り返り](../development-retrospectives.md)
- Codex の環境では公開ページの再試行でも名前解決に失敗し、Docker ソケットも権限エラーだった。Claude Code に引き継いで照合した（上の「公式情報の照合結果」）。
- 照合の実測: Issue 本文 5 件・公式ページ（nginx・Node.js・Redis・PHP・MySQL）・イメージ 7 タグ・実行版・Redis の包含関係の確認で **約 4 分 30 秒**（経過時間。公式ページの読み取り 4 件は並行）。nginx の系列選定も含む。残りは各 PR の更新作業とテストで、版変更の互換確認はテストの実行時間が主になる。
- 未確認: Sail の再 build で入る PHP の版、8.4.13.1 の内容、開発用ポート（`0.0.0.0` に bind）が LAN から届くか（WSL2 のネットワーク設定次第）、Redis の GHSA 一覧と 8.10.0 の対応。
- 公式照合先。 [nginxの配布系列](https://nginx.org/en/download.html)・[nginxのadvisory](https://nginx.org/en/security_advisories.html)・[PHPの変更履歴](https://www.php.net/ChangeLog-8.php)・[Node.jsの候補版](https://nodejs.org/en/blog/release/v24.24.0)・[Node.jsのセキュリティ発表](https://nodejs.org/en/blog/vulnerability)・[Redisの候補版](https://github.com/redis/redis/releases/tag/8.10.5)・[Redisのadvisory](https://github.com/redis/redis/security/advisories)・[MySQL 8.4のリリースノート](https://dev.mysql.com/doc/relnotes/mysql/8.4/en/)・[Oracleのセキュリティ情報](https://www.oracle.com/security-alerts/)
