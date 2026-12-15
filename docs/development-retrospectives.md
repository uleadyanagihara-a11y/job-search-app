# 開発の振り返り

開発やマージで時間がかかった事例を記録する。次の事例は先頭に追加し、日付、影響、原因、取った対応、今後の改善事項、関連 PR を残す。改善を実施したら、この記録から実施 PR を参照できるようにする。

## 2026-12-14 M2 のマージと依存更新

### 発生したことと対応

- **M2 のマージが依存関係の監査で止まった。** #83 の Composer audit は3パッケージに14件の指摘を報告し、npm audit も失敗した。#74 の依存更新を取り込んで再確認したが、指摘は残った。#84 で Composer・npm の依存を更新し、修正版を選べなかった開発用 npm 依存の3件は理由と再評価条件を記録して一時許容した。週次監査で修正手段や解消を検出した際の Issue 通知も追加した。[#74](https://github.com/uleadyanagihara-a11y/job-search-app/pull/74)・[#84](https://github.com/uleadyanagihara-a11y/job-search-app/pull/84)・[許容記録](accepted-vulnerabilities.md)
- **npm の13件一括更新で Vue Router の型エラーが出た。** #82 の Vue Router `5.5.0` → `5.7.0` で、ログイン画面と再設定テストが参照していた `router.options.history.state` が型エラーになった。#88 で再設定完了通知をブラウザの `window.history.state` から読むようにし、両方の版で型チェックとテストを通した。[#88](https://github.com/uleadyanagihara-a11y/job-search-app/pull/88)
- **更新前の CI と更新後の CI の判別に時間がかかった。** Dependabot にリベースを依頼した後も、#82 の先端には #88 が入っておらず、旧コミットの Frontend が失敗していた。GitHub API で `main` を取り込み、更新後の CI が6件とも成功した時点で #82 をマージした。[#82](https://github.com/uleadyanagihara-a11y/job-search-app/pull/82)
- **ローカルの検証環境が CI とずれていた。** Codex の環境から GitHub や Docker に接続できず、取得やテストの一部を手元の端末で実行した。最初の Laravel 検証では `.env.example` の開発用メール・キャッシュ設定がテスト設定に優先して3件失敗した。CI 相当の環境変数でやり直すと失敗は0件だった。[Laravel の CI 設定](../.github/workflows/ci.yml)

監査修正の #84 を先にマージし、M2 本体の #83、認証同期の #86 の順に取り込んだ。Sail・PHPUnit の #85 と開発手順の #87 も別 PR でマージした。[#83](https://github.com/uleadyanagihara-a11y/job-search-app/pull/83)・[#85](https://github.com/uleadyanagihara-a11y/job-search-app/pull/85)・[#86](https://github.com/uleadyanagihara-a11y/job-search-app/pull/86)・[#87](https://github.com/uleadyanagihara-a11y/job-search-app/pull/87)

### 今後の改善事項

1. **GitHub の必須チェックを確認する。** #82 のマージ欄では、失敗した Frontend が `non-required` と表示された。運用文書で必須としている6ジョブが、実際の `main` のルールセットに登録されているか照合する。[CI の運用](development.md)
2. **Vue Router の更新を個別 PR にする。** Dependabot の `npm-minor-patch` グループから `vue-router` を外し、型の互換対応が必要でもほかの更新を先に検証できるようにする。[Dependabot 設定](../.github/dependabot.yml)
3. **監査を日次で実行し、新しい指摘も通知する。** `main` で Composer と npm の監査を毎日実行し、新規の指摘を Issue で知らせる。#84 の週次通知は、許容済み npm 指摘の再確認が対象。新規指摘の日次通知は未実施。[監査と通知を追加した #84](https://github.com/uleadyanagihara-a11y/job-search-app/pull/84)
4. **更新後のコミットで CI を確認する。** リベースやブランチ更新後は PR の先端コミットを取り直し、そのコミットに対する CI と失敗ステップを確認する。GitHub CLI では対象リポジトリを `-R` で明示し、チェックの URL が必要なら `gh pr view --json statusCheckRollup` を使う。ローカルで Laravel テストを再現するときは、CI と同じ環境変数を渡し、メール・キャッシュは `phpunit.xml` のテスト設定を使う。[CI ワークフロー](../.github/workflows/ci.yml)・[PHPUnit 設定](../phpunit.xml)
