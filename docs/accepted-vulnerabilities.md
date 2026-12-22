# 許容した脆弱性の記録

修正しないと決めた依存の脆弱性と、その理由・前提・再評価の条件を記録する。
npm の advisory は `frontend/audit-accepted.json` に ID を載せ、CI の `npm audit (frontend/)` job
（`frontend/scripts/check-npm-audit.mjs`）が照合する。リストと本書は必ず同時に更新する。

Composer（`composer audit`）には許容の仕組みを置いていない。advisory が出たら依存を更新して直す。

## 許容中

### @vue/test-utils の依存（minimatch / glob）

#### 対象

| advisory | 深刻度 | package（現在の版） | 経路 | 修正版 |
| --- | --- | --- | --- | --- |
| [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249)（`**/../` を含む glob pattern の前処理で globParts が増幅し、CPU・メモリを消費する DoS） | moderate | `minimatch@10.2.6` | `@vue/test-utils` → `js-beautify@2.0.3` → `editorconfig@3.0.2` / `glob` → `minimatch` | `11.0.1`（ただし依存元が `^10.2.x` / `~10.2.4` を要求） |
| [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c)（除外パターンの波括弧展開に上限が適用されない） | moderate | `glob@13.0.7` | `@vue/test-utils` → `js-beautify@2.0.3` → `glob` | `14.0.5` より新しい修正版 |
| [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4)（エスケープした文字列が意図と異なる範囲に一致する） | moderate | `minimatch@10.2.6` | `@vue/test-utils` → `js-beautify@2.0.3` → `editorconfig@3.0.2` / `glob` → `minimatch` | `11.0.8` 以上 |

既存の `GHSA-g3hv-75wg-m249` は 2026-11-05、残る2件は 2026-12-14 から許容する。

2026-12-22 の `npm ci` は間接的に影響を受けるパッケージを含めて moderate 5件と表示した。`npm run audit:check` は advisory の ID ごとに照合し、検出したのは上表の3件だけだった。

2026-11-16 に `eslint@10.15.0`・`@eslint/config-array@0.23.6` が `minimatch@^11.0.5` に対応したため、
lockfile を更新し、この経路は `minimatch@11.0.8` になって解消した（`package.json` の範囲内の更新）。

2026-11-19 に `typescript-eslint@8.73.0`（`typescript-estree` が `minimatch@^11.0.1`）が公開されたため、
`typescript-eslint` を `^8.73.0` に上げ、この経路は `minimatch@11.0.9` になって解消した。

2026-12-14 時点で、`@vue/test-utils` の最新版 `2.6.0` も `js-beautify@^2.0.0` を使う。最新版 `js-beautify@2.0.3` は `editorconfig@^3.0.2` と `glob@^13.0.6` を要求するため、`minimatch@11` を使う `editorconfig@4.0.3` や修正済みの `glob@15.0.3` を選べない。
`npm audit` の `fixAvailable` は `@vue/test-utils@2.4.11` へのダウングレードのみ。`js-beautify` またはその依存元が対応したら、許容中の3件を再評価する。

#### 決定

- 依存元が修正版に対応するのを待つ。ダウングレードはしない（ESLint 10 の flat config・Vue Test Utils の現行 API を使っている）。
- `package.json` の `overrides` で `minimatch` 11 系・`glob` 14 系を強制しない。依存元の要求範囲を外れ、lint やテストの動作が保証されなくなるため。

#### 許容する理由

- **devDependencies だけで、配信物に入らない。** 2026-12-14 の `npm audit --omit=dev` は 0 件だった。
- **アプリは `js-beautify` のコマンドを実行しない。** Vue Test Utils はコンポーネントテストで HTML 整形用の API を使う。該当する `glob` と `editorconfig` は `js-beautify` のコマンド側から参照される。外部入力はファイル探索やパターンに渡さない。

#### 前提（崩れたら再評価する）

1. これらの package を本番の実行時（Laravel や配信する JS）で使わない。
2. 外部・利用者由来の文字列を glob pattern として `minimatch` / `glob` に渡さない。
3. 下記「CI の実行制限」を守る。

## 解消済み

- **2026-12-14〜2026-12-22 [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g)（`@vue/test-utils` → `js-beautify` → `glob@13.0.7`）。**
  特定のパスで絶対パスの除外パターンが適用されない問題。[影響範囲の訂正](https://github.com/github/advisory-database/commit/bd105e83f10eb20594dcc7c9d05e64b8aeeeb2ce)で対象が `>=14.0.0 <14.0.6` になり、`13.0.7` は対象外となった。
  [12月22日の監査](https://github.com/uleadyanagihara-a11y/job-search-app/actions/runs/50955303564/job/157304489530)で検出されなくなったため、`glob` の版は変えずにこの1件を許容リストから外した。

- **2026-12-14: [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4)（`@vue/test-utils` → `js-beautify` → `glob`）。**
  `glob` を `13.0.6` から `13.0.7` に更新した後の監査で、この advisory が出なくなったため許容リストから削除した。

- **2026-10-22〜2026-11-05: [GHSA-rj75-hqrm-r3gf](https://github.com/advisories/GHSA-rj75-hqrm-r3gf)（`postcss-selector-parser@6.1.5`、`tailwindcss@3.4.19` 経由）。**
  flat selector の解析が二乗の計算量になる CPU exhaustion（moderate）。修正版は `7.1.6` だけで、`tailwindcss` / `postcss-nested` が `^6` を要求するため許容していた。
  2026-10-26 に advisory の影響範囲が `< 6.1.5` と `>= 7.0.0, < 7.1.6` に改められ、`6.1.5` が修正版になったため `npm audit` に出なくなった。版は変えていない。
  （その後 2026-11-12 に Tailwind CSS 4 へ移行し、`tailwindcss@3` 経由のこの依存は無くなった。）
- **2026-10-22〜2026-10-26: [GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)（`braces@3.0.3`、`tailwindcss` → `chokidar` / `micromatch` 経由）。**
  high、stack exhaustion の DoS。2026-10-23 に GitHub が advisory を取り下げ（withdrawn）、`npm audit` に出なくなった。版は変えていない。

## CI の実行制限

許容している advisory はいずれも、PR のコード（設定ファイルや pattern）を書き換えれば lint・テスト・build を止められる種類のものである。
そのため `.github/workflows/ci.yml` で次を守り、CI で信頼できない PR のコードを無制限に実行しない。

- trigger は `pull_request` を使い、`pull_request_target` は使わない（PR のコードを base branch の権限・secrets で動かさない）。
- token の権限は `contents: read` だけ。`actions/checkout` は `persist-credentials: false` で、PR のコードから token を読めないようにする。
- workflow から secrets を参照しない。
- すべての job に `timeout-minutes` を付ける（DoS で runner を占有させない）。
- `npm-audit` job は lockfile だけを検査し、`npm ci` しない（依存の install script を動かさない）。

GitHub のリポジトリ設定でも、外部からの PR の workflow 実行に承認を要求する（ファイルでは管理できないため手動で確認する）。

- Settings → Actions → General → **Approval for running fork pull request workflows from contributors** を
  **Require approval for all external contributors** にする。
- private repository の場合は、同じ画面の **Fork pull request workflows** で fork からの PR の実行を許可しないか、
  **Send write tokens to workflows from pull requests** と **Send secrets to workflows from pull requests** を無効のままにする。

## 再評価の条件と手順

毎週月曜 9:00 JST の `main` の CI で、npm audit が利用可能な修正手段を検出したか、許容済みの advisory を検出しなくなった場合は、リポジトリ所有者を担当者にした再確認 Issue を作る。同じ件名の Issue が開いている間は追加しない。

CI の `npm audit (frontend/)` job（PR・main への push・毎週月曜 9:00 JST の schedule で実行）は次の場合に失敗する。

| 失敗の内容 | 意味 | 対応 |
| --- | --- | --- |
| `未許容の advisory` | 新しい脆弱性が公開された | 修正するか、本書に追記してから `audit-accepted.json` に載せる |
| `修正手段が公開された` | 今より古い版へのダウングレード以外で直せるようになった（例: `editorconfig` が `minimatch` 11 系に対応し、`npm update` で上がる。依存元の新しい major で直る） | 更新して解消を確認し、`audit-accepted.json` と本書の「許容中」から「解消済み」に移す |
| `許容済みの advisory が出なくなった` | 依存の更新や advisory の改訂で解消した | `audit-accepted.json` から削除し、本書の「許容中」から「解消済み」に移す |

`修正手段が公開された` は、`npm audit` の `fixAvailable` が「直接依存を lockfile の版より古い版に戻す major 変更」のときだけ無視する
（依存元が修正版に対応していないとき、npm は脆弱な依存を含まない大昔の版を提案してくるため）。

このほか、次のときにも本書の判断を見直す。

- advisory の内容（深刻度・影響範囲）が更新されたとき。
- 上の「前提」のどれかが崩れるとき。

ローカルでの確認:

```bash
docker compose run --rm --no-deps frontend npm run audit:check
docker compose run --rm --no-deps frontend npm audit
docker compose run --rm --no-deps frontend npm ls minimatch glob
```
