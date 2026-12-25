# 求人・応募ドメインの設計（M1）

求人・応募まわりの業務ドメインの MVP 設計。2026-11-07 に決定した。
M2 以降の実装はこの文書を基準にし、方針を変えるときはこの文書を先に直す。

- 認証・認可の層分け、403/404、409/422 の使い分け、middleware の実行順、feature test の観点は
  `docs/inertia-removal-migration.md` §5.5.5 に従う。本書はそれを各 resource に当てはめたもの。
- 画面は原則ログイン必須（同 §6.1）を維持する。求人一覧も未ログインには見せない。
- 本番公開（production 構成とリリース）は後回しにする（「11. スケジュール」）。

「決定」と書いたものは M1 で合意済み。「実装時に確定」と書いたものは、方針だけ決めて値や細部を実装する Milestone で決める。

## 1. ロール

**決定**: 1 アカウント 1 ロール。`users.role` に `seeker`（求職者）/ `company`（企業担当者）を持つ。

- ロールは作成時に決まり、変更しない。1 人が求職者と企業担当者を兼ねる場合は別アカウントにする。
- 求職者は既存の `POST /api/auth/register` で登録し、`role=seeker` になる。登録 API にロールの入力は持たせない（企業担当者は招待でしか作れない）。
- 企業担当者は `company_members` で `companies` に属する。`company_members.user_id` は unique（1 人は 1 社だけに属する）。
- 既存 user は migration で `seeker` にする。
- ロールの判定は Policy に書き、専用 middleware にしない（§5.5.5）。
- `role` と所属企業は利用者が変えられない（**決定**）。`User` の `#[Fillable]` にも、profile 更新などの FormRequest の validation にも入れない（`ProfileController` は FormRequest の `profileAttributes()`（`validated()` から `name`・`email` だけを取り出したもの）を `fill` する。rules と取り出す key の両方に入れない）。`PATCH /api/profile` に `role` を送っても変わらないことを feature test で確認する。
- 企業担当者のメールアドレス変更には現在の password を必須にし、変更したら古いアドレスに通知メールを送る（**決定**。session を奪われたときにアカウントごと乗っ取られないようにするため。求職者にも同じ扱いにするかは M2 の API 契約で決める）。
- SPA がロールで画面を振り分けられるよう、M2 で `/api/user`（と `/api/profile`）の response に `role` と、企業担当者なら所属企業の id を足す。router guard の振り分けは表示のためだけで、データの保護は API の Policy が担う（§6.1）。

## 2. 企業アカウントの作成

**決定**: 運営が artisan command で企業と最初の担当者を作り、招待メールを送る（案 a）。企業が自分で登録する画面、申請フォーム、管理画面は作らない。

- 理由: 偽の企業による求人詐欺を防ぎ、応募者の個人情報を確認済みの企業にだけ渡すため。招待の仕組みは、後から担当者の追加（企業内での招待）や申請・承認制へ広げるときにも使う。
- 流れ:
  1. 運営が `company:create` で `companies` と招待を作り、招待メールを送る（command の一覧は `docs/domain-api-contract.md` M2.5）。
  2. 担当者はメールの URL から SPA の招待受諾画面を開き、名前と password を設定する。
  3. 受諾すると `role=company` の user と `company_members` を作り、ログイン状態にする。メールの到達で本人確認できているので、`email_verified_at` は受諾した時刻にする。
- 招待（`company_invitations`）: token は hash にして保存し、期限付き・1 回だけ使える。同じ email に招待し直したら古い token は無効にする。受諾 API は guest 用で throttle を付ける。
- token を API の path に入れない（**決定**）。招待受諾画面は URL の token を読み、検証・受諾の API へは POST の body で送る（access log に残る箇所を、画面を開いたときの 1 回に減らすため）。外部への Referer による漏れは、nginx の `Referrer-Policy: same-origin` で防ぐ（M0 で入れる。既存のパスワード再設定 URL にも効く）。同一 origin への request（CSRF cookie・API・asset）には画面の URL が Referer として付くため、nginx の access log は Referer を出さない形式（`docker/nginx/default.conf` の `log_format no_referer`）にする（2026-11-21。`docker/nginx/smoke-test.sh` で確認）。upstream のエラー時の error log には Referer が残る（development では許容。`docs/development.md`）。
- 受諾時の email は招待に保存したものだけを使い、request では受け取らない。受諾してログインさせるときは session を作り直す（session fixation 対策）。停止中の企業への招待は受諾できない。
  - 実装時に確定: 有効期限、既に登録済みの email を招待した場合の扱い（artisan の時点でエラーにし、受諾時にも 409）。
- 招待受諾画面は未ログインで開く guest route（`meta.access: 'guest'`）にする。§6.1 で公開する画面にこれを追加する。
- 開発用・E2E 用の seeder は固定の password の user を作るため、`local`・`testing` 以外の環境で実行したら例外にする（本番で誤って実行しても user ができないようにする）。
- 開発・E2E: artisan は Playwright から呼べないため、`laravel.e2e` の `migrate:fresh` に E2E 用 seeder（企業と担当者）を付ける。招待の受諾は Mailpit からメールの URL を取って E2E で確認する。
- E2E 用 seeder は、テストで使う求職者・企業担当者もまとめて作る。各テストが register API で user を作ると rate limit の待ち（最大約 1 分）が spec の数だけ積み上がるため、register 自体の確認は 1 つの spec に絞る。
- 企業が自分で登録する方式は、偽の企業への審査・停止・通報の仕組みが最初から必要になるため採らない。

### 企業の停止

**決定**: 確認済みの企業でも後から問題が起きた場合に備え、運営が artisan command で企業を停止・再開できるようにする（`companies.suspended_at`）。

**原則（決定、2026-11-19）**: 停止は「凍結」として扱う。

- 企業の側の人（担当者）は何もできない。
- 企業の側のデータ（求人・応募・メッセージ）は消さず、`status` も変えない。停止中かどうかは毎回 `suspended_at` から判定するので、再開すれば停止前の状態に戻る。
- 求職者ができるのは、自分のデータを読むことと、自分の側を閉じる操作（辞退）だけ。

操作ごとの扱い（M3 以降の Milestone は、API 契約にこの表の status・code を写す）:

| 誰が | 操作 | 停止中の扱い | 決めた・入れた時期 |
| --- | --- | --- | --- |
| 担当者 | login | password が正しければ `403 company_suspended`（誤りなら `422`） | M2（実装済み） |
| 担当者 | ログイン中の全 API（プロフィール・password・アカウント削除・求人の管理・選考・メッセージなど、logout 以外） | `api.company.active` が logout して `403 company_suspended` | M2（実装済み）。M3 以降の API も業務 API の route group に入れるだけで止まる |
| 担当者 | logout | できる（`204`） | M2（実装済み） |
| 担当者 | メール確認のリンク（web callback） | 確認しない。logout して SPA の `/login?company_suspended=1` へ redirect する | 2026-11-19（実装済み） |
| 担当者 | password 再設定（guest） | できる。再設定しても login させないため、停止中は login で止まる | M2（変更なし） |
| 招待された人 | 招待の lookup・accept | `409 conflict`。運営の `company:invite` も停止中の企業には送らない | M2（実装済み） |
| 運営 | 停止・再開 | `company:suspend` / `company:resume`。停止で求人・応募の `status` は変えない | M2（実装済み） |
| 求職者 | 求人の検索 | 停止中の企業の求人は出さない | M4 |
| 求職者 | 求人の詳細 | `404 not_found`（一覧と詳細で見える範囲を揃える。§5.5.5） | M4 |
| 求職者 | 企業情報の閲覧 | `404 not_found`（求人の詳細と同じ。5 章） | M4 |
| 求職者 | 新しい応募 | `404 not_found`。詳細と同じにし、`409` で求人があることを知らせない | M5 |
| 求職者 | 自分の応募の一覧・詳細 | 読める。求人のタイトルなどは応募の response に埋め込んで出し、求人の詳細へのリンクは出さない。企業が利用できるか（例 `company.is_active`）を返し、SPA は「この企業は現在利用できません」と出す（停止の理由は返さない） | M5 |
| 求職者 | 辞退（`withdrawn`） | できる。企業には影響せず、求職者が自分の応募を整理できるため | M5 |
| 求職者 | メッセージを読む・既読にする | できる。スレッドにも「この企業は現在利用できません」と出す（停止の理由が詐欺の場合に、求職者がメッセージの誘導を信じないようにするため） | M5.5 |
| 求職者 | メッセージを送る | `409 conflict`。相手は読めず、停止中の担当者に通知メールも送らないため。`rejected` / `withdrawn` の応募で送れないのと同じ形 | M5.5 |
| 求職者 | 未読件数 | 停止中の企業からの未読も数える（読めるため） | M5.5 |
| — | 停止の前に queue に積まれた通知メール | 送る直前に、宛先の担当者の企業と、相手（送り手・応募先）の企業が停止中か確かめ、停止中なら送らない | M5 |

- 求職者に見せる求人の条件（公開中・締切前・企業が停止していない）は `JobPosting` の 1 つの scope（例 `visibleToSeekers()`）にまとめ、検索・詳細・応募のすべてで使う（**決定**）。query ごとに条件を書くと、停止の条件を書き忘れやすいため。feature test では、表の求職者の行ごとに停止中の企業の場合を確かめる。
- 応募と停止がほぼ同時に起きても lock はしない。停止の判定は `suspended_at` の 1 列だけで、許してしまうのは境目の一瞬の応募だけのため。
- 再開したとき: 求人・応募・メッセージは停止前の状態に戻る（求人の `published_at` も変えないので、新着順の位置も停止前のまま）。期限内の招待はまた受諾できる。session と「ログイン状態を保持する」の cookie は戻らないので、担当者はログインし直す。

詳細:

- 停止中の企業の担当者はログインできない。ログイン中の担当者は、request ごとに停止状態を確認する middleware（`api.company.active`）で締め出す（**決定**、2026-11-16 変更）。停止中なら session を無効にして `403 company_suspended` を返す。ログイン済みの session は停止の後も残るが、この middleware があるので使えない。
  - 当初は停止の artisan command が `sessions` の行を消し、middleware は作らない方針だった。変えた理由は 2 つ。`SESSION_DRIVER` が `database` 以外だと行の削除が何もしないまま成功し、締め出せないことに気づけない。login と停止が同時に起きると、停止前の状態で認証した login が、削除の後に session を書き込んで残り、以後は誰も確認しない。
  - 対象は `auth:sanctum` の全 API（logout を除く）。付け忘れは `ApiEndpointContractTest` で検出する。企業担当者の request だけ、所属企業を読む query が増える。
  - API ではない web route のメール確認 callback（`/auth/email/verify/…`、web の `auth` だけを通る）は、この middleware も `ApiEndpointContractTest` も対象にならない。そのため、停止の確認を controller（`VerifyEmailController`）の先頭に書く（2026-11-19）。web route を足すときは、同じ確認が要るかを考える。
- 停止の command は担当者の `remember_token` も作り直す。「ログイン状態を保持する」の cookie からの再認証も上の middleware で止まるが、cookie 自体も無効にしておく（`NewPasswordController` が password 再設定時に行っているのと同じ方法）。login を拒否するときの status・code は M2 の API 契約で決める。
- 既存の応募とメッセージは消さない。求職者は自分の応募を引き続き読める（上の表）。

## 3. エンティティ

```text
users ─┬─ seeker_profiles (1:1)
       ├─ seeker_educations / seeker_work_histories / seeker_qualifications (1:n)
       └─ company_members (n:1) ── companies
companies ─┬─ company_invitations (1:n)
           └─ job_postings (1:n) ── applications (1:n) ─┬─ application_status_changes (1:n)
                                        │               ├─ application_messages (1:n)
                                        users(seeker)   └─ application_message_reads (1:n)
```

| テーブル | 主な列 | 備考 |
| --- | --- | --- |
| `users` | 既存 + `role` | |
| `seeker_profiles` | `user_id`（PK）, 希望勤務地, 希望職種（自由入力）, 自己 PR | 履歴書はファイルで受け取らず、サイト内で入力した内容として持つ（16 章）。集めない情報は下記 |
| `seeker_educations` / `seeker_work_histories` / `seeker_qualifications` | `user_id`, 学歴（学校名・年月など）/ 職歴（勤務先・年月・職務内容など）/ 資格・免許（名称・取得の年月） | 履歴書の中身（16 章）。M4.5 で足す |
| `companies` | 名前, 説明, Web サイト, 所在地（都道府県）, `suspended_at` | |
| `company_members` | `company_id`, `user_id`（unique） | 企業内の役割（owner 等）は MVP では持たない |
| `company_invitations` | `company_id`, `email`, token の hash, `expires_at`, `accepted_at` | |
| `job_postings` | `company_id`, タイトル, 本文, 雇用形態, 勤務地（都道府県）, 給与の単位（`salary_type`）, 給与の下限・上限, `status`, `published_at`, `deadline_at` | |
| `applications` | `job_posting_id`, `user_id`, `status`, 応募時のメッセージ, `applied_at` | unique(`job_posting_id`, `user_id`) |
| `application_status_changes` | `application_id`, 変更前後の status, 変更した user, `created_at` | 記録だけで、画面は MVP 後 |
| `application_messages` / `application_message_reads` | 「6. メッセージ」 | |

- 都道府県、雇用形態、給与の単位（月給・年収・時給）は PHP の enum にし、マスタテーブルにしない。
- **集めない情報（決定）**: 厚生労働省の「公正な採用選考」や職業安定法の指針で収集が不適切とされる情報（本籍・出生地、家族構成、思想・信条・宗教など）の項目は作らない。年齢・性別による募集の制限は原則禁止されているため、生年月日・性別も項目にせず、求人の条件や検索条件にもしない。項目を足すときはこの方針に照らして判断する。履歴書（16 章）もこの方針に従い、証明写真の欄も作らない。
- 職種マスタは持たない（キーワード検索で代用する）。
- 列の型・長さ・index は実装する Milestone で確定する。
- **命名（決定）**: 求人の model は `JobPosting`（テーブルは `job_postings`）にし、`Job` とは呼ばない。Laravel の queue が `jobs` テーブルと `App\Jobs` 名前空間を使うため。
- **命名**（2026-12-25）: 履歴書の model・テーブル・API の path に `resume` という語を使わない。企業の再開の command（`company:resume`）と紛らわしいため。テーブルは `seeker_` で始める（上の表）。
- **本文の書式（決定）**: 求人の本文、企業の説明、自己 PR、履歴書の自由入力（職務内容など）、応募時のメッセージ、メッセージは**プレーンテキスト**にし、表示時は改行だけを反映する（CSS の `white-space: pre-wrap` 等）。`v-html` は使わない。Markdown 等の書式を入れる場合は、sanitize の方針を先に決める。

## 4. 状態遷移

### 求人（`job_postings.status`）

```text
draft ──▶ published ──▶ closed
              ▲            │
              └────────────┘ (再公開)
```

- 締切（`deadline_at`）を過ぎた求人は、バッチで `closed` にせず、query の条件で受付終了として扱う。
- 許可しない遷移は `409 conflict`。
- `company_id` は request で受け取らず、操作する担当者の所属企業から決める。status の変更（公開・終了・再公開）は専用の endpoint にし、作成・編集の request では受け取らない。`published_at` はサーバー側で入れる。
- 応募があった後も求人は編集できる（**決定**）。応募者の画面には最新の求人を表示し、応募時点の求人の保存や編集履歴は MVP 後にする。

### 応募（`applications.status`）

```text
applied ──▶ screening ──▶ interview ──▶ offered
   │            │             │            │
   └────────────┴─────────────┴────────────┴──▶ rejected（企業） / withdrawn（求職者）
```

- 終了状態は `rejected` / `withdrawn`。内定の承諾・辞退は MVP 後。
- 誰がどの遷移をできるかは分ける（**決定**）。辞退（`withdrawn` にする）は求職者だけ、それ以外の status の変更は応募先企業の担当者だけができる。endpoint と Policy の ability を分け（例: 辞退と選考ステータスの変更）、求職者が自分の応募を `offered` 等にできないことを feature test で確認する。
- 締切後の応募、重複応募、許可しない遷移は `409 conflict`。重複応募は DB の unique 制約を正とし、`UniqueConstraintViolationException` を 409 に変換する（§5.5.5）。
- status を変えるたびに `application_status_changes` に 1 行足す（後から足すと過去の履歴を取り戻せないため、記録は MVP から行う）。
- 辞退（`withdrawn`）した求人には再応募できない（**決定**。unique 制約のまま）。辞退の確認画面に「辞退すると同じ求人には応募できません」と表示する。
- 応募には `seeker_profiles` の必須項目（自己 PR など。項目は M5 で確定）が入力済みであることを求める（**決定**）。足りなければ `422 validation_failed` を返し、SPA はプロフィール画面へ案内する。履歴書（16 章）のどの項目を必須に含めるかも M5 で確定する。
- 応募 API には throttle を付ける（値は M5 で確定）。

## 5. 見える範囲と認可

§5.5.5 に従う。業務 API はすべて `auth:sanctum` と `api.verified` を付け、最初の業務 API を入れる M2 で `api.verified` を `SubstituteBindings` の前へ移す。

| resource | 見られる・操作できる人 | 権限が無いとき |
| --- | --- | --- |
| 公開中の求人（検索・詳細） | 求職者 | 企業担当者なら `403 forbidden` |
| 企業情報（名前・説明・Web サイト・所在地） | 求職者 | 企業担当者なら `403 forbidden`。停止中の企業は `404 not_found` |
| 自社の求人（下書き・終了を含む）の閲覧・編集 | 自社の担当者 | 他社の担当者なら `404 not_found` |
| 応募 | 応募した求職者本人、応募先企業の担当者 | `404 not_found` |
| 求職者プロフィール・履歴書（16 章） | 本人、その求職者から応募を受けた企業の担当者（求職者が辞退した応募しか無い企業は見られない） | `404 not_found` |
| メッセージ | その応募の求職者本人、応募先企業の担当者 | `404 not_found` |

- 他社の求人は、公開中でも企業側の API では `404 not_found`（**決定**、2026-11-19）。公開中だけ `403` にすると、ID を順に試して他社の非公開の求人の ID を見分けられるため。企業側（`/api/company/...`）と求職者側の route を分け、持ち主の判定は Policy の 1 つの private method にまとめる。SPA で編集ボタンを隠すのは表示のためだけで、拒否するのは API の Policy（§5.5.5「403と404の使い分け」）。
- 求職者が見る企業情報（**決定**、2026-12-25）: 求職者は、求人から企業情報（名前・説明・Web サイト・所在地）を見られる。出し方（求人の詳細に載せるか、企業ごとのページを作って公開中の求人を並べるか）と、公開中の求人が無い企業を見せるかは M4 の契約で決める。停止中の企業は見せない（2 章）。担当者・招待・`suspended_at` は返さない。Web サイトの URL は `http`・`https` だけを受け付け（M3 の validation）、link には `rel="noopener noreferrer"` を付ける。
- 企業に見せる求職者プロフィールは**最新の内容**にする（**決定**）。応募時点のスナップショットは持たない。履歴書も同じ。
- 企業に求職者の連絡先（メールアドレス等）は見せない（**決定**）。やり取りは「6. メッセージ」で行い、連絡先を伝えたい求職者は自分でメッセージに書く。履歴書にも連絡先の欄は作らない（16 章）。

## 6. メッセージ

**決定**: 応募 1 件につきスレッド 1 つ。やり取りできるのは、その応募の求職者と、応募先企業の担当者だけ。

- 応募していない相手には送れない（企業から先に連絡する手段、つまりスカウトに相当するものは作らない）。
- 送れるのは文章だけ（2000 文字まで、超えたら `422`）。添付ファイル、送信後の編集・削除はできない。
- 送信 API には throttle を付ける（値は M5.5 で確定）。
- 本文中の URL は自動でリンクにしない（企業を装ったフィッシングへの誘導を防ぐため）。
- 応募が `rejected` / `withdrawn` になったら、読めるが送れない（`409 conflict`）。応募先の企業が停止中のときも同じ（2 章「企業の停止」）。
- WebSocket も定期的な取り直し（polling）も使わない。スレッド画面を開いたとき・送信したとき・「更新」ボタンを押したときだけ取得する。新着は通知メールとナビゲーションの未読件数で知らせる。
- ナビゲーションの未読件数は画面遷移のときに取得し、定期的には取り直さない。集計のため `application_messages(application_id, id)` に index を張る。
- 既読はユーザーごと（`application_message_reads`: `application_id`, `user_id`, `last_read_message_id`）。MVP では 1 社の担当者は実質 1 人だが、後から担当者を複数にするときに作り直さないため。
- 通報・ブロックは作らない（企業は運営が確認済みのため、問題があれば運営が DB を見て対応する）。

API:

| method / path | 用途 |
| --- | --- |
| `GET /api/applications/{application}/messages` | 新しい順に最大 100 件程度を取得（pagination は件数が増えてから入れる。上限は M5.5 で確定。response の形は先に決める。15 章） |
| `POST /api/applications/{application}/messages` | 送信 |
| `PUT /api/applications/{application}/messages/read` | 既読にする（GET に副作用を持たせない） |
| `GET /api/unread-counts` | ナビゲーションの未読件数 |

## 7. 通知メール

| 契機 | 宛先 |
| --- | --- |
| 応募があった | 応募先企業の担当者全員 |
| 応募の status が変わった | 求職者 |
| メッセージを受け取った | 相手側（求職者、または企業の担当者全員） |

- メッセージの通知は、宛先の user の未読が 0 件から 1 件になったときだけ送る（連続して送られても 1 通で済む）。
- メールには本文を載せず、「新着メッセージがあります」と画面へのリンクだけにする（メールに個人情報を載せないため）。
- 送信は queue で行う。開発では Mailpit で確認する。
- 現在 `QUEUE_CONNECTION=database` だが `compose.yaml` に worker が無く、このままでは開発環境でメールが送られない。最初に queue でメールを送る M5 で `queue:work` の service を足す。E2E（`laravel.e2e`）は `QUEUE_CONNECTION=sync` にする。

## 8. アカウント削除

既存の `DELETE /api/profile` を、関連データに合わせて次のように変える（**決定**）。

- 求職者: 応募と、その応募のメッセージ・選考履歴・既読を cascade で消す（個人情報を残さないため）。履歴書（学歴・職歴・資格。16 章）も cascade で消す。
- 企業担当者: その企業の最後の担当者は削除できない（`409 conflict`）。削除した担当者が送ったメッセージは残し、`sender_user_id` を null にして「退会した担当者」と表示する。
- 求人の削除（物理削除するか、`closed` にするだけか）は M3 で確定する。

## 9. 求人検索（M4）

- 条件: キーワード（タイトル・本文の LIKE）、都道府県、雇用形態、給与（単位と下限の組。異なる単位どうしは換算せず、同じ単位の求人だけを比べる）。
- 停止中の企業の求人は出さない。
- キーワードの LIKE（`%…%`）は index が効かないが、MVP の規模では許容する。公開状態・締切・停止の条件を同じ query の where で先に絞り、遅くなったら FULLTEXT（ngram）を試し、それでも足りなければ Meilisearch へ移す（15 章）。
- 並び順: 新着順（`published_at DESC, id DESC`。一意にする理由は 15 章）。
- pagination あり。一覧と詳細で見える範囲を揃える（§5.5.5）。件数（`per_page`）には上限を設ける（業務 API の一覧すべて同じ）。
- キーワードの `%`・`_`・`\` はエスケープしてから LIKE に渡す（ワイルドカードとして効かないようにする）。
- Meilisearch（Scout）は入れない。検索を強化するときに、職種マスタと一緒に検討する。

## 10. MVP の範囲

| 入れる | 入れない（MVP 後） |
| --- | --- |
| ロール、企業の招待（artisan） | 企業内での担当者の招待画面（テーブルは対応済み） |
| 求人管理、求人検索、求職者が見る企業情報 | 職種マスタ、Meilisearch |
| 履歴書の作成（サイト内で入力）、印刷、PDF（16 章） | 履歴書ファイルのアップロード、証明写真 |
| 応募、選考ステータス、選考履歴の記録 | 選考履歴の画面、内定の承諾・辞退 |
| アプリ内メッセージ | 添付ファイル、WebSocket、通報・ブロック |
| 通知メール | お気に入り |
| | スカウト、管理画面、企業の自己登録・申請 |

MVP 後の優先度は、お気に入り → 担当者の招待画面 → 選考履歴の画面の順を想定する。

範囲の変更（2026-12-25）: 求職者が見る企業情報と、履歴書の作成・印刷・PDF を MVP に入れた。それまで履歴書は「アップロード」として MVP 後に置いていた。アップロードは引き続き MVP 後（16 章）。

## 11. スケジュール

| # | 期間（目安） | 内容 |
| --- | --- | --- |
| M0 | 11/09〜11/13 | profile 移植の PR、本書の PR、E2E の CI job、README、nginx に `Referrer-Policy: same-origin`（password 再設定・招待の URL の token が Referer で外部に漏れないようにする。`docker/nginx/smoke-test.sh` でヘッダを確認）（完了） |
| M1 | 〜11/07 | 本書（完了） |
| M1.5 | 11/16〜11/20 | Tailwind CSS 4 への移行と、デザインを差し替えやすくする土台（「12. デザイン」）（完了） |
| M1.6 | 11/23〜11/27 | 日本語化（「14. 日本語化」）（完了） |
| M2 | 11/30〜12/11 | 求職者プロフィールの編集画面、複数ロールの E2E helper、M2 の最後に CLAUDE.md のコーディング規約の追記、`users.role`、`companies`・`company_members`・招待（artisan、招待受諾画面）、`seeker_profiles`、最初の Policy、`api.verified` の priority 変更、ロールによる画面の振り分け、`/api/user` への `role` の追加、企業の停止、E2E 用 seeder、開発用 seeder（`DatabaseSeeder`。以降の Milestone で求人・応募・メッセージを足していく）（完了） |
| — | 12/14〜12/22 | サーバーソフトの更新（Node.js 24.24・nginx 1.30、Redis・PHP・MySQL のパッチ更新。Issue #70・#71・#76・#89・#90。`docs/development.md` 5 節・8 節） |
| M2.5 | 12/23〜12/24（予定は 12/23〜12/25、1/05〜1/08） | デザイン素材の選定（Login と求人一覧の 2 画面で試作して比較。12/23 に daisyUI に決定）と、既存画面への適用（年明けの予定を前倒しして 12/24 に実施）（「12. デザイン」）（完了） |
| — | 12/28〜1/04 | 年末年始 |
| M2.5b | 1/05〜1/08 | 画面の骨組みの見直し（Laravel のロゴと Breeze 由来の配置をやめる。見本を 2〜3 案作って選び、既存の全画面に適用する）（「12. デザイン」） |
| M3 | 1/11〜1/22 | 企業の求人管理と企業情報の編集（API・画面） |
| M4 | 1/25〜2/05 | 求職者の求人検索・一覧・詳細、求職者が見る企業情報 |
| M4.5 | 2/08〜2/26 | 履歴書（学歴・職歴・資格の入力、表示、ブラウザでの印刷、PDF）（「16. 履歴書」） |
| M5 | 3/01〜3/19 | 応募、選考ステータスと履歴、企業の応募者一覧（応募者の履歴書の表示・印刷を含む）、求職者の応募履歴と辞退、応募・status 変更の通知メール、queue worker の service（E2E は `sync`） |
| M5.5 | 3/22〜4/02 | メッセージ、未読件数、メッセージの通知メール、最後に、ログイン後の最初の画面へ載せる要約（ロール別） |
| M6 | 未定（後回し） | production 構成（`docs/inertia-removal-migration.md` Phase 5・7）と公開（「13. 公開前に確認すること」） |

ログイン後の最初の画面は、求職者は求人検索（M4）、企業担当者は求人管理（M3）にする（「12. デザイン」の「骨組みの見直し」）。そこへ要約（例: 求職者には応募中の件数と未読、企業には新しい応募と公開中の求人）を載せるか、載せるなら何を出すかは M5.5 で決める。

更新管理の検討（A〜L の工程。[検討計画](software-maintenance-plan.md)）は、本番構成を決める M6 の前まで見送る（2026-12-18 の判断）。1 人開発・本番公開前の段階では、`docs/development.md` 7 節の運用（更新の種類ごとに上げる速さを決める）で足りるため。緊急のセキュリティ更新は検討を待たず、通常のテスト・レビュー・承認を経て入れる。

デザイン素材の選定と適用は M2.5 で行う（**決定**。M3 以降の画面を最初から素材で作り、後から差し替える画面を減らすため）（「12. デザイン」）。

計画変更（2026-12-18）: サーバーソフトの更新を M2.5 の前に行い、M2.5 以降の期間を 3〜4 週間後ろへずらした（各 Milestone の長さは変えていない）。
M2.5 の試作は `frontend/package.json` と `package-lock.json` を何度も書き換えるため、Node.js・npm の更新を先に済ませて衝突を避ける。
nginx 1.28 系はサポートが終了している。素材の適用は既存画面すべてに及ぶので、基盤の更新と混ぜると不具合の原因を切り分けにくい。

計画変更（2026-12-25）: 画面の骨組みの見直し（M2.5b）と履歴書（M4.5）を足し、求職者が見る企業情報を M4 に入れた。
M2.5b は、M2.5 の適用を前倒しで終えて空いた 1/05〜1/08 に行うので、M3・M4 の期間は変わらない。
M4.5 の 3 週間（入力・表示・ブラウザでの印刷に 2 週間、PDF に 1 週間）の分だけ、M5 と M5.5 を後ろへずらした（長さは変えていない）。
履歴書を応募（M5）の前に置くのは、応募のときに企業へ見せる中身が履歴書で決まるため。後に置くと、企業が応募者を見る画面を作り直すことになる。
M2.5b という名前にしたのは、`docs/domain-api-contract.md` の節番号「M2.6 SPA の route」と紛らわしくなるのを避けるため。

### 進め方: API 契約を先に書く

**決定**: M2〜M5.5 の各 Milestone は、実装の前にその Milestone の業務 API の契約を文書にし、レビューしてから実装する（認証まわりで `docs/phase0-api-contract.md` を先に固めたのと同じ進め方）。

- 書く先は `docs/domain-api-contract.md`（Milestone ごとの節）。最初の M2 で作る。
- 書く内容: method / path、middleware（`auth:sanctum`・`api.verified`・throttle・Policy の ability）、request の field と validation、response の body（`docs/inertia-removal-migration.md` §5.1 の規約に従う）、status と error code、403 と 404 のどちらにするか（§5.5.5）、feature test の観点。
- 書き方は表を中心にし、共通の規約（§5.1・§5.5.5）は参照するだけで繰り返さない。経緯や理由は判断が分かれたものだけ 1〜2 行で書く。実装より文書のほうに時間がかかる状態にしない。
- 契約を確定した後に endpoint 名や status を変えるときは、先に契約の文書を直す。

## 12. デザイン

**決定**: 見た目は後から無料のデザイン素材（Tailwind の部品集、daisyUI、shadcn-vue など）に差し替える前提で作る。素材は M2.5 で選ぶ。

### Tailwind CSS 4 への前倒し（M1.5）

現在メンテされている無料素材の多くは Tailwind CSS 4 前提のため、Tailwind CSS 4 への移行を M2 の前に行う（画面が少ない今のほうが移行範囲が小さい）。これは `docs/inertia-removal-migration.md` の「移行完了後の後続変更: Tailwind CSS 4」を前倒しするもの。

- Tailwind CSS 3 時点の build・component/E2E test・主要画面の表示を baseline にし、移行後も同じであることを確認する。
- `@tailwindcss/vite` を使うか PostCSS 構成を続けるかは、移行時に v4 の方式を評価して決める。
- `.github/dependabot.yml` の Tailwind CSS major の ignore、CLAUDE.md の Tailwind CSS 3 の記述、`@tailwindcss/forms` の扱いを同じ変更で直す。

完了（2026-11-12）:

- `@tailwindcss/vite` を採用した（v4 の推奨構成で、PostCSS・Autoprefixer が不要になる）。設定は `frontend/src/assets/app.css` に移し、`@tailwindcss/forms` は `@plugin` で使い続ける。class を探す範囲は v3 と同じ `index.html` と `src/` に限った。
- 主要画面 25 状態（guest 画面・422・focus・dashboard・dropdown・profile・削除 modal・mobile menu。desktop と mobile）を v3 で撮り、移行後に 0 pixel 差になるまで直した。移行ツール（`@tailwindcss/upgrade`）の書き換えに加えて手で直したのは、`ring-opacity-5`（移行ツールが見落とした）、`space-y-6` の最後の子が閉じた Modal の余白、Modal の panel が backdrop の下に描かれる（v4 の `transform` は単体では stacking context を作らない）の 3 つ。
- button の cursor（v4 は default）は、スクリーンショットに出ないため互換 style で v3 の pointer に戻した。

### 差し替えやすくする土台（M1.5）

- 色は意味で名前を付けた token（`primary`、`danger`、`surface` など）を CSS 変数で定義し、画面・部品はそれを使う。既存の部品・画面にある Breeze 由来の `indigo-*`・`gray-*` を置き換える。
- class を検査している component test（4 箇所）は、`aria-current` などの属性や表示状態を見る形に直す。以後、class を検査する test は書かない。
- M2 以降の新しい画面は、カード、ページ見出し、バッジ、表、空の状態などを部品にし、画面ファイルに見た目を直接書かない（この規約は M1.5 で CLAUDE.md のコーディング規約に追記する）。

完了（2026-11-12）: token は `frontend/src/assets/app.css` の `@theme` に定義した（面 `canvas`・`surface*`・`overlay`、文字 `fg-*`、線 `line-*`、濃い面 `emphasis*`、`primary-*`・`danger-*`・`success-*`）。値は今の palette を参照し、置き換え前後で主要画面 25 状態が 0 pixel 差であることを確認した。class を検査していた test は `aria-current` と `isVisible()` に直し、responsive menu の開閉は `v-show` にした。規約は CLAUDE.md の「コーディング規約」に追記した。

### 素材の選び方と取り込み方

M2.5 では daisyUI・shadcn-vue・HyperUI の 3 候補で、ログインと求人一覧の 2 画面を試作して比べる。求人一覧は M4 で実装するため、試作では各候補で同じ仮データを使う。試作用の画面は採用後に消し、M4 の画面は選んだ素材で作り直す。

| 候補 | 取り込み方と依存 | 既存の token・部品との相性 |
| --- | --- | --- |
| daisyUI（第一候補） | Tailwind CSS の plugin を追加し、`btn` や `card` などの class を使う | 既存の Vue 部品に適用し、theme の色を用途ごとに既存の token に対応させる。例えば主ボタンの背景は `emphasis`、フォーカスリングは `primary-500` を使う。theme や base style が既存のフォームや共通レイアウトに与える影響も確認する |
| shadcn-vue（対抗候補） | `.vue` の部品を取り込み、使う部品に応じて Reka UI や class・アイコン用の依存を追加する | 既存の Vue 部品に見た目を当てはめる案と、開閉部品まで取り込む案で工数が変わる。Reka UI の開閉やフォーカス管理を使う案は、既存部品を使う方針の見直しを含めて評価する |
| HyperUI（依存を追加しない比較基準） | HTML の例を Vue に移す。静的な例の利用にパッケージ追加は不要 | `gray-*` などの palette を既存の token に置き換える手作業がある。開閉が必要な例は動作を既存の Vue 部品で実装する |

試作では次を比べる。

- ログインと求人一覧の見た目。デスクトップとモバイルで、OS 標準の日本語フォントを使ったときの折り返しや表示崩れを確認する。
- 既存の token・Vue 部品に合わせる手間と、M3 で使う表・バッジ・空の状態を共通部品として作る手間。
- 既存構成に対する本番用 build の CSS・JS のサイズ増分を、同じ build 条件で測る。
- role・label で要素を探す既存の test を実行する。ユーザーメニューでは開閉状態の通知、プロフィールの削除モーダルではダイアログの名前と初期フォーカスを確認する。どちらも Tab・Escape で操作し、Escape で閉じたときにフォーカスが開いたボタンへ戻るかを確認する。

試作を始めるときに、各素材の出典・version・ライセンスと Tailwind CSS 4 との互換性を確認する。パッケージの追加が必要な場合は、事前に承認を得る。

#### 採用時の取り込み方

- 採用した素材は、M2.5 のうちに既存の画面（認証・profile・求職者プロフィール・招待受諾）と `frontend/src/components/` の部品に適用する。M3 以降の画面は最初から素材で作る。
- 開閉などの動きは既存の Vue 部品（`Dropdown`、`Modal` など）に任せ、素材の独自 JS（Flowbite・Preline の素の JS など）は入れない。素材の HTML を移すときも、既存の部品が付けている `aria` 属性を残し、role・label とキーボード操作を確認する。
- 独自の CSS を持ち Tailwind の preflight とぶつかりやすい UI ライブラリ（Vuetify、Quasar など）は採らない。
- 取り込んだ素材は、出典・version・ライセンスを記録する（記録先は下の「選定の結果」）。有料版の無料サンプル、Figma Community のファイル、写真・イラストは、ライセンスを個別に確認する。
- 日本語は web フォントを使わず、OS 標準の日本語フォント（`system-ui`、Hiragino Sans、Meiryo 等の fallback の指定）で表示する（**決定**）。日本語の web フォントは数 MB になり初回表示が遅くなるため。素材の見た目のためにどうしても使う場合は、`unicode-range` で分割したものに限る。

### 選定の結果（2026-12-23）

**決定**: 素材は daisyUI を採用する。見た目は daisyUI に付属の theme `corporate`（青、角の丸み 0.25rem、線 1px、影なし）を元にする。

| 項目 | 内容 |
| --- | --- |
| 出典 | https://daisyui.com （npm の `daisyui`） |
| version | 5.8.3（試作と適用で使った版。適用した 2026-12-24 時点の最新。`package.json` は `^5.8.3`） |
| ライセンス | MIT |
| 取り込み方 | Tailwind CSS の plugin（`app.css` の `@plugin 'daisyui'`）。devDependency で、JS は持たない |

3 候補を同じ token・同じ配置で試作して比べた結果（試作前の同じ画面との差。本番用 build の gzip 後）:

| 候補 | 追加する依存 | CSS | JS | 既存の test | ユーザーメニューのキーボード操作 |
| --- | --- | --- | --- | --- | --- |
| HyperUI | なし | +0.17 kB | +0.26 kB | そのまま通る | 既存と同じ（下の 3 点が不足） |
| daisyUI | 1（`daisyui`） | +7.34 kB | −0.02 kB | そのまま通る | 既存と同じ |
| shadcn-vue（見た目だけ当てる） | 5（`cn`・`class-variance-authority`・`reka-ui`・`@vueuse/core`・`@lucide/vue`。lock では 26 package） | +1.16 kB | +15.28 kB | Vitest に `test.deps.optimizer` の設定を足せば通る（無いと router test が 5 秒の timeout を越える） | 既存と同じ |
| shadcn-vue（user menu を DropdownMenu にする） | 同上 | +1.39 kB | +43.76 kB | 7 件の書き直しが要る（項目が `menuitem` になり、閉じている間は描画されない） | 3 点とも解消 |

- 試作前の大きさは CSS 7.19 kB・JS 59.09 kB（gzip 後）。プロフィールの削除モーダルのキーボード操作は、どの候補でも通った。
- **見た目の差は小さかった**。同じ token（色）・同じ配置にそろえると、差は角の丸みと余白くらいになる。画面の印象を決めるのは色・角の丸み・線の太さの設定なので、素材は依存・大きさ・test への影響で選んだ。
- daisyUI にした理由: 依存が 1 つで JS が増えない。既存の test がそのまま通る。色・角の丸み・線の太さを theme の変数でまとめて変えられる（付属の theme 4 つを同じ画面に当てて見比べ、`corporate` を選んだ）。
- shadcn-vue を採らない理由: 開閉を既存の部品に任せるこのアプリでは、依存と JS の増分に見合う利点が無い。開閉部品まで取り込めばキーボード操作の不足は解消するが、同じ不足は既存の `Dropdown` を直せば解消できる。
- HyperUI を採らない理由: 最も軽いが、例を写すたびに palette を token へ置き換える手作業があり、色や丸みをまとめて変える仕組みが無い。
- 候補外も確認した: Nuxt UI は無料で保守も活発だが、app 全体を包む部品と独自の色体系・開閉部品を前提にする。PrimeVue 5 は独自ライセンス（無料枠に条件があり license key が要る）。Preline UI・Flowbite・FlyonUI は開閉に素材の JS が要る。Meraki UI はバッジ・空の状態の例が無く、2025-07 から更新が無い。

ユーザーメニューのキーボード操作の不足（素材と関係なく、既存の `Dropdown` にある）: 閉じているとき・開いているときの `aria-expanded` が無い（2 点）、Escape で閉じたときに開いた button へ focus が戻らない。既存画面への適用のときに直す。

適用のときに気を付けること（試作で分かったこと）:

- `@plugin 'daisyui'` の `themes` を使うものだけに絞る。既定のままだと、OS がダークモードの人に `dark` theme が当たる。
- 入力欄・select・checkbox の見た目は daisyUI の class（`input`・`select`・`checkbox`）が持つため、`@tailwindcss/forms` は読み込まない（適用のときに package も外した）。
- `select` は daisyUI が `appearance: base-select` を使うため、`block` と併用すると文字が上に寄る（試作では `flex!` を付けた）。
- `badge-soft` の文字色は基調色そのもので、薄い地の上では読みにくい。濃い token（`primary-700`・`success-700`・`danger-700`）を重ねる。
- 色の持ち方は適用のときに決める。試作（`proto/m2.5-daisyui`）は、token を元にして daisyUI の theme が token を参照する向きにした（「色は token だけを使う」規約を保てる）。この向きを続ける場合は、token の値と theme の角の丸み・線・影を `corporate` に合わせる。

試作は local の `proto/m2.5-*` branch にある（merge しない）。試作用の画面（`/proto/jobs`）と撮影・キーボード確認の spec は、適用の作業には持ち込まない。

### 適用の結果（2026-12-24）

既存の画面すべて（認証の 6 画面・招待受諾・dashboard・profile・求職者プロフィール・404）と、`frontend/src/components/` の部品・2 つの layout に daisyUI を適用した。規約は `.claude/rules/frontend.md` の「見た目」に書いた。

**決定**: 色は、daisyUI の theme を元にして token が theme を参照する向きにする（試作とは逆）。

- `app.css` の `@plugin 'daisyui'` で `corporate` を既定の theme にし、token（`canvas`・`surface`・`fg-*` など）の値は theme の色から `color-mix()` で作る。
- 理由: 選定のときに見比べた見本（`corporate` をそのまま当てたもの）と同じ色になる。theme を変えれば token も一緒に変わる。
- 部品・画面は引き続き token だけを使う（daisyUI の色名の utility `bg-base-100`・`text-primary` 等は書かない）。使わなくなった token（`surface-subtle`・`fg`・`fg-faint`・`line-subtle`・`emphasis-hover` など）は消した。

`corporate` から変えた点と、読みやすさの確認（コントラスト比。WCAG の基準は通常の文字で 4.5 以上）:

| 対象 | 値 | 対応 |
| --- | --- | --- |
| 主ボタンの白い文字（`primary` の上） | 4.14 → 4.66 | theme の `primary` を `oklch(58% …)` から `oklch(55% …)` へ少し濃くした（変えたのはこの 1 つ） |
| error の色そのままの文字（白の上） | 2.92 | 文字には使わない。`danger-700`（白の上 5.81、`canvas` の上 4.72）と `danger-900` を使う |
| success の色そのままの文字（白の上） | 3.30 | 文字には使わない。`success-700`（白の上 9.73）を使う |
| 説明文 `fg-muted`、非選択の nav `fg-subtle` | 8.86、5.93（`canvas` の上 7.21、4.83） | そのまま使う |
| link の文字 `primary-700` | 8.48 | 色だけに頼らないよう、下線を常に出す |

適用と合わせて直したこと:

- ユーザーメニュー（`Dropdown`）のキーボード操作の不足 3 点を解消した。trigger の button に `aria-expanded`・`aria-controls` を付け、Escape で閉じたときに開いた button へ focus を戻す。E2E（`authenticated-shell.spec.ts`）で確かめる。
- 画面ファイルに直接書いていた見た目を部品に寄せた。足した部品は `TextLink`（文中の link。`to` が無ければ button）、`StatusMessage`（結果・案内。`role="status"`）、`SectionHeading`（区画の見出し）。`AlertMessage`・`StatusMessage` は daisyUI の `alert`（薄い地の箱）にした。`Checkbox` は文言を slot で受けて label を持つ。
- guest の画面（`GuestLayout`）は、画面の見出し（h1）を route の `meta.title` から出し、主ボタンを横幅いっぱいにして、他の画面への link を card の下（`footer` slot）に置く。これまで guest の画面には h1 が無かった。
- `menu` の選択中の色は、既定では theme の `neutral`（黒）になるため、responsive menu の選択中と同じ色（`primary-50`・`primary-700`）に変えた。
- 使わなくなった `@tailwindcss/forms` を依存から外した（入力欄・select・checkbox の見た目は daisyUI の class が持つ）。

大きさと test（本番用 build の gzip 後。適用前の `main` と同じ条件で測った）:

| | 適用前 | 適用後 |
| --- | --- | --- |
| CSS | 6.85 kB | 12.89 kB（+6.04 kB） |
| JS | 55.81 kB | 55.75 kB（−0.06 kB） |
| Vitest | 250 件 | 261 件（既存はそのまま通る。部品と `Dropdown` の 11 件を足した） |
| E2E | 19 件 | 20 件（既存はそのまま通る。ユーザーメニューのキーボード操作の 1 件を足した） |

見た目は、全画面を desktop（1280px）と mobile（390px）で撮って確かめた（422・alert・メニュー・削除モーダル・keyboard の focus を含む）。撮影の spec は repo に入れていない。

### 骨組みの見直し（M2.5b）

**決定**（2026-12-25）: Laravel 標準のひな形（Breeze）から引き継いだ骨組みをやめ、求人サイトとしての画面にする。M2.5 で変えたのは色・角の丸み・線で、次のものが Breeze のまま残っている。

| 残っているもの | 場所 |
| --- | --- |
| Laravel のロゴ | `ApplicationLogo.vue`（login などの guest の画面と、navigation の左上） |
| 配置（上の navigation、見出しの帯、灰色の地に白い card） | `AuthenticatedLayout.vue`・`GuestLayout.vue` |
| dashboard（「ログインしています。」と出るだけ） | `DashboardView.vue` |
| profile（card が 3 つ縦に並ぶ） | `views/profile/` |
| favicon が無い | `frontend/index.html` に指定が無い |

進め方は M2.5 と同じにする。見本を 2〜3 案作って比べて選び、選んだ案を既存の全画面に適用する。

- 比べる画面: login、ログイン後の最初の画面（求職者・企業担当者）、profile。desktop と mobile の両方。
- 試作は local の `proto/m2.5b-*` branch で行い、merge しない。
- 見本に入れること: アプリ名の文字ロゴ、login の画面に出すサービス名とひとことの説明、ロール別に組み直した navigation、ログイン後の最初の画面。

方針:

- Laravel のロゴは使わない（Laravel のロゴであり、公開前に必ず差し替えるもの）。アプリ名の文字ロゴにし、画像・web フォント・package は追加しない。favicon も用意する。
- サービスの表示名（今は `Job Search App`）を日本語の名前にするかは M2.5b で決める。変える場合は、route の title（`frontend/src/router/index.ts` の `APP_NAME`）、メールの差出人名（`.env.example` の `APP_NAME`）、README をそろえる。
- ログイン後の最初の画面は、求職者は求人検索（M4）、企業担当者は求人管理（M3）にする。それらができるまでは、ロールごとの案内を出す仮の画面にする（「ログインしています。」はやめる）。
- navigation は、求職者と企業担当者で項目を分ける（例: 求職者は「求人を探す・応募履歴」、企業担当者は「求人管理・応募者」）。まだ無い機能の項目は、その機能を作る Milestone で足す。M2.5b では、項目が増えても崩れない枠組みまでを作る。
- `/dashboard` の path と route 名は、メール確認 callback の redirect 先（`/dashboard?verified=1`）、招待受諾の `meta.redirect_to`、`meta.roles` が合わないときの送り先に使っている（`docs/inertia-removal-migration.md` §5.4・§6.1、`docs/domain-api-contract.md` の M2）。path を変えるかは M2.5b で決め、変えるなら先に契約を直す。
- M2.5 から引き続き守ること: daisyUI と theme `corporate`、色は token だけを使う、開閉は既存の Vue 部品に任せる、navigation の項目は `navigation.ts` の一覧から描く、test は role・label で要素を探す。ユーザーメニューと削除モーダルのキーボード操作（「素材の選び方と取り込み方」の確認項目）は、見本でも確かめる。
- 認可（API の Policy と route の `meta.roles`）は変えない。
- 適用の前後で全画面を desktop と mobile で撮り、見比べて確かめる（M2.5 の適用と同じ）。

## 13. 公開前に確認すること

- 求職者の情報を集めて企業に渡すサービスは、改正職業安定法（2022 年 10 月施行）の「特定募集情報等提供事業者」として届出が必要になる可能性がある。的確な表示や苦情処理の体制などの義務もある。公開前に確認する。
- 利用規約・プライバシーポリシー（メッセージで求職者が伝えた連絡先は、企業が控えている可能性があり取り消せないこと等）。
- 応募・メッセージ・履歴書など個人情報の保存期間（MVP では消さない）。職業安定法の指針では、個人情報は目的に必要な範囲で管理し、不要になったら消すことが求められているため、選考終了から何日で消すか等を決める。
- 運用（M6 で用意する）:
  - DB のバックアップと復元手順
  - 死活・性能の監視、エラー通知（Sentry 等）、ログの保存先と保存期間
  - 企業アカウントの二要素認証（求職者の個人情報を見られるため）
  - メール送信サービスと、送信ドメインの認証（SPF・DKIM・DMARC）
  - queue worker の常駐と再起動（deploy 時の `queue:restart`）
- セキュリティ（M6 で用意する）:
  - nginx のセキュリティヘッダ: CSP、`X-Content-Type-Options: nosniff`、`frame-ancestors`（または `X-Frame-Options`）、HSTS。`Referrer-Policy` は M0 で入れ済みのものを production 構成にも入れる
  - cookie: `SESSION_SECURE_COOKIE=true`。`SESSION_ENCRYPT`（現在 `false`）をどうするか決める
- SPA の auth store（M6 までに決める）: プロフィール更新の response を `setUser` で反映する処理は、送信中に logout されると user を復活させる（取得系の通信は世代番号で防いでいる。`frontend/src/stores/auth.ts`）。送信前の世代と照合して捨てるか、このまま許容するかを決める（起きるのは保存の直後に logout したときだけで、server の session は無効なので次の API の 401 で戻る）。`setUser` を通信の完了後に呼ぶ書き込みを足すときは、それより前に決める。

## 14. 日本語化（M1.6）

**決定**: 画面・API のメッセージ・メールを日本語にする。多言語化はしない。

現状は `APP_LOCALE=en`・`APP_FAKER_LOCALE=en_US` で `lang/` も無く、validation のメッセージ、認証・パスワード再設定のメール、SPA の文言（Breeze 由来）がすべて英語。画面が増える前、かつデザイン素材の試作より前に日本語にする。

- Laravel: `lang/ja`（validation・auth・passwords・pagination）を用意し、`APP_LOCALE=ja`・`APP_FALLBACK_LOCALE=ja`・`APP_FAKER_LOCALE=ja_JP` にする（`.env.example`・CI・`laravel.e2e` も揃える）。validation の属性名（`attributes`）を日本語にする。認証メール・パスワード再設定メールの件名と本文を日本語にする。
- API の error の `message`（`docs/inertia-removal-migration.md` §5.1）も日本語にする。SPA は `code` で分岐し、`message` の文言には依存しない。
- SPA: 多言語化しないため vue-i18n は入れず、文言を直接日本語で書く（`frontend/index.html` は既に `<html lang="ja">`）。
- テスト: 英語の文言で要素を探している component test・E2E（`getByRole('button', { name: 'Log in' })` 等）と、英語の message を検査している Laravel の feature test を書き換える。
- 日本語フォントは web フォントを使わず OS 標準のものにする（「12. デザイン」）。`font-sans` の fallback に日本語フォントを明示するのはここで行う。

完了（2026-11-12）:

- `lang/ja` に validation・auth・passwords・pagination を置き、通知メール（メール認証・パスワード再設定）と mail の layout の文言は `lang/ja.json` で訳した。`lang/en` は置かない（英語は使わないため。Laravel 同梱の英語は key が無いときの表示にだけ残る）。
- locale は `config/app.php` の既定値も `ja`・`ja_JP` にし、`.env.example` と CI の Laravel テストの env も揃えた（`laravel.e2e` は `.env` を読む）。
- validation の属性名は `lang/ja/validation.php` の `attributes` に field 名ごとに書く（field を足したら一緒に足す）。
- `passwords.user`（email の user が無い）は `passwords.token` と同じ文にした。reset-password はどちらも `errors.token` に出すため、英語のままだと「user が見つからない」と表示され、email の登録有無が分かっていた。
- SPA の文言は画面・route の title・部品の slot に直接日本語で書いた。Playwright の `getByLabel` は部分一致のため、「パスワード」と「新しいパスワード（確認）」のように一方が他方を含む label は `exact: true` で探す。
- `font-sans` の fallback に `Hiragino Sans`・`Hiragino Kaku Gothic ProN`・`Noto Sans JP`・`Meiryo` を足した（英数字は Figtree のまま）。
- 訳が読まれていることは `tests/Feature/LocalizationTest.php`（validation・login・reset・メール 2 種）で確かめる。
- Laravel 同梱の英語（`auth`・`pagination`・`passwords`・`validation`）にある key が `lang/ja` にもあることを `tests/Unit/TranslationKeysTest.php` で確かめる。Laravel の更新で rule が増えると、Dependabot の PR の CI で落ちる。
- 日本語は単語の途中でも折り返すため、320px 幅で「パスワードを再／設定」のようにボタンの文字が 2 行になっていた。ボタンの部品（`PrimaryButton`・`SecondaryButton`・`DangerButton`）に `whitespace-nowrap` を付け、ボタンを並べる行は `flex-wrap` で行ごと折り返すようにした。ボタンの `text-xs uppercase tracking-widest`（Breeze 由来の英語向けの指定）は、デザイン素材の選定時に見直す。

## 15. データ量と性能（M3〜M5.5）

求人が 10 件では速くても、10 万件で遅くなる・ページ送りがずれることがある。一覧を持つ API を足す Milestone で、次を契約と test に入れる（2026-11-19 検討）。

M2 の時点では一覧の API が無く、N+1 は無い。`api.company.active` の `companyMember->company` の lazy load は request ごとに一定の回数で、件数に比例しないため問題にしない。M2 のテーブルの index（`company_members.user_id` の unique、`company_invitations` の `email`・`token_hash`、FK の列）は足りている。

### 並び順とページ送り

- 一覧の並び順は、一意になるよう最後に `id` を足す（**決定**）。求人の新着順は `published_at DESC, id DESC`。`published_at` は重なることがあり（再開した企業の求人は `published_at` を変えずに戻る。2 章）、一意でないとページをまたいで同じ求人が 2 回出たり、どのページにも出なかったりする。
- 一覧の API は最初からページ送りにする。求人検索（9 章）だけでなく、企業側の求人一覧（M3）・応募の一覧（M5）も同じ。`per_page` の上限は全一覧で同じ値にし、超えたときに `422` にするか上限に切り詰めるかは M3 の契約で決める。
- `paginate()` は毎回 `COUNT(*)` を実行し、キーワードの LIKE があると同じ条件の走査が 2 回になる。総件数を画面に出すかを M4 の契約で決め、出さないなら `simplePaginate()`（次のページの有無だけ）にする。
- MVP は OFFSET 方式でよい。後ろのページが遅くなったら `cursorPaginate()` に移す（並び順が一意なら移せる）。
- メッセージの一覧（6 章）は MVP では 1 ページだけ返すが、後からページ送りを足しても SPA を直さずに済むよう、response の形（`data` と `meta` 等）は M5.5 の契約で最初から決めておく。

### index

実装する Milestone で `EXPLAIN` を見て確定する（3 章）。候補:

| テーブル | index | 使う query |
| --- | --- | --- |
| `job_postings` | `(status, published_at, id)` | 求職者の検索（公開中を新着順）。都道府県・雇用形態は件数を見てから足す（足しすぎると書き込みが遅くなる） |
| `job_postings` | `company_id`（FK） | 企業側の求人一覧 |
| `applications` | unique(`job_posting_id`, `user_id`) | 企業側の求人ごとの応募一覧 |
| `applications` | `user_id`（FK）。新着順にするなら `(user_id, applied_at)` | 求職者の自分の応募一覧 |
| `application_messages` | `(application_id, id)` | スレッドの取得と未読件数（6 章で決定済み） |

- 停止の条件（`visibleToSeekers()`）は `companies` との EXISTS か JOIN になる。`companies` は件数が少なく主キーで引くため、どちらでもよい。
- キーワードの `%…%` は index が効かない（9 章で許容）。遅くなったときは、Meilisearch の前に MySQL の FULLTEXT index（`ngram` parser。日本語を扱え、service を足さずに済む）を試す。

### N+1

- 開発・test では `Model::preventLazyLoading(! app()->isProduction())` を `AppServiceProvider` に入れ、一覧で `with()` を書き忘れると例外にする。Eloquent は 2 件以上まとめて取得した model の lazy load だけを止めるため、1 件の lazy load（`api.company.active` 等）は止まらない。
- 一覧の endpoint ごとに、2 件と 20 件で query の回数が同じことを feature test で確かめる（`DB::getQueryLog()` で数える）。`preventLazyLoading` では、Resource の中で行ごとに `count()` 等を呼ぶ query を拾えないため。
- N+1 になりやすい所: 求人一覧の企業名（`jobPosting.company`）、応募の一覧（`application.jobPosting.company`、企業側は `application.user.seekerProfile`）、求職者の応募一覧の `company.is_active`、応募ごとの未読件数（`withCount` か `GROUP BY` で 1 回の query にする）。履歴書（学歴・職歴・資格）は応募の一覧には載せず、応募の詳細でだけ読む（16 章）。

### 大量データでの確認（M4 の終わり）

- local 専用の seeder（`RunsOnlyInLocalEnvironments`）で求人 10 万件・企業 1,000 社・応募数十万件を入れ、検索の query を `EXPLAIN` で見る（`type: ALL` の全件走査や `Using filesort` が無いか）。CI では動かさない。
- 開発環境では `DB::whenQueryingForLongerThan()` で遅い request を log に出す（MySQL の slow query log は `compose.yaml` の `command` の変更とコンテナの再作成が要るため使わない）。
- ここでキーワード検索の速さが許容できるかを判断し、FULLTEXT へ移すかを決める。

## 16. 履歴書（M4.5）

**決定**（2026-12-25）: 履歴書は、求職者がサイト内で入力して作る。ファイル（PDF 等）のアップロードは受け付けない（MVP 後に判断する）。印刷は履歴書だけを対象にし、ブラウザの印刷機能を先に作って、サーバーで作る PDF を同じ Milestone の後半に足す。

- 入力にした理由: ファイルを扱わないので、大きさの上限・ファイルの検査・保存先・削除の管理が要らない。項目をこちらで決められるので、「集めない情報」（3 章）と「企業に連絡先を見せない」（5 章）の決定を変えずに済む。アップロードされた履歴書には生年月日・住所・電話番号・写真が入っていて、どちらの決定とも食い違う。
- 履歴書は 1 人に 1 つ。既存の求職者プロフィール（希望勤務地・希望職種・自己 PR）に学歴・職歴・資格を足したものを、履歴書として扱う。

### 項目

| 区分 | 項目 | 持つ場所 |
| --- | --- | --- |
| 氏名 | 名前 | `users.name`（既存） |
| 希望 | 希望勤務地、希望職種 | `seeker_profiles`（既存） |
| 自己 PR | 自己 PR | `seeker_profiles`（既存） |
| 学歴 | 学校名、学部・学科など、入学・卒業の年月、卒業・中退などの区分 | `seeker_educations`（1:n） |
| 職歴 | 勤務先、在籍の年月（在職中を表せるようにする）、職務内容 | `seeker_work_histories`（1:n） |
| 資格・免許 | 名称、取得の年月 | `seeker_qualifications`（1:n） |

- 欄を作らないもの: 生年月日、性別、証明写真、住所、電話番号、メールアドレス、本籍、家族（3 章・5 章の決定）。
- 志望動機は求人ごとに違うので履歴書には持たず、応募時のメッセージ（M5）に書く。
- 学歴・職歴の年月は持つ（履歴書として必要なため）。年齢を推測できるので、求人の検索条件や、企業側の応募者の絞り込み・並び替えには使わない。年月を必須にするかは M4.5 の契約で決める。
- 実装時に確定（M4.5 の契約）: 列の型・長さ、区分ごとの行数の上限、並び順、必須の項目、ふりがなを足すか。
- 既存の求職者プロフィールの画面（M2）を履歴書の入力画面に広げるか、画面を分けるかも契約で決める。学歴・職歴・資格をまとめて 1 回で保存するか、行ごとの endpoint にするかも同じ。

### 見える範囲

- 求職者プロフィールと同じにする（5 章）。見られるのは本人と、その求職者から応募を受けた企業の担当者だけで、それ以外は `404 not_found`。認可は `SeekerProfilePolicy` を広げて使う。
- M4.5 で作るのは、求職者本人の入力・表示・印刷・PDF まで。企業の担当者が応募者の履歴書を見る・印刷する画面は、応募ができる M5 で作る。
- 企業側の応募者の一覧には履歴書を載せず、応募の詳細でだけ読む（15 章の N+1）。

### 印刷と PDF

**決定**（2026-12-25）: ブラウザの印刷機能（下の 1）を先に作り、サーバーで作る PDF（下の 2）を足す。パソコンでもスマホでも使われる想定で、スマホではブラウザの印刷の操作が分かりにくいため、PDF も用意する。

1. ブラウザの印刷: 履歴書を表示する画面に印刷用の style（`@media print`）を付け、navigation やボタンを隠して A4 縦に収める。package は追加しない。画面をそのまま印刷する簡単なものにとどめ、きちんとした様式は PDF に任せる（様式を 2 か所で直さずに済ませるため）。
2. PDF: Laravel が PDF を作って返す API（`GET`、`Content-Disposition: attachment`）を足す。
   - PDF を作る package と日本語フォントは M4.5 で選ぶ（候補: dompdf、mPDF。フォントは IPAex フォント、Noto Sans JP など）。ライセンス・保守の状況・日本語の表示・大きさを確かめ、追加の前に承認を得る。
   - PDF は保存しない。request のたびに作って返す（ファイルを保存しない方針を保ち、アカウント削除のときに消すものを増やさない）。
   - 認可は履歴書の表示と同じ Policy にする。作るのに時間がかかるので throttle を付ける（値は M4.5 で確定）。
   - 入力された文字は escape して template に入れる。package が外部の URL やサーバー上のファイルを読みに行かない設定にする（履歴書の文字から、サーバー側の通信やファイルの読み取りを起こさせないため）。
   - API client（`frontend/src/api/client.ts`）は JSON 専用で、JSON 以外の response を error として扱う。PDF の受け取り方（link で開くか、client を対応させるか）は契約で決める。

印刷と PDF に共通すること:

- 様式は、一般的な履歴書の様式を参考にし、上の「欄を作らないもの」を除いたものにする。
- 1 ができた時点で、パソコンとスマホ（iPhone・Android）で印刷と PDF 保存を試し、困った点を 2 の様式に反映する。
- 採らない方式: ブラウザの中で PDF を作る方式（日本語フォントを利用者の端末に読み込ませるため重い）、サーバーで headless Chrome を動かす方式（サーバーに Chrome が要り、更新を管理する対象が増える）。
- test: 印刷用の style は、E2E で `page.emulateMedia({ media: 'print' })` にして navigation やボタンが隠れることを確かめる。PDF は feature test で status・header・認可・PDF として読めることまでを確かめ、見た目は目で見て確かめる。

### 他の章との関係

- 応募（4 章）: 応募に必要な項目に履歴書のどれを含めるかは M5 で確定する。
- アカウント削除（8 章）: 学歴・職歴・資格は cascade で消す。
- seeder: 開発用・E2E 用の seeder に、履歴書を入力済みの求職者を足す。

### ファイルを受け取る機能を後から足す場合（MVP 後）

MVP ではファイルを受け取らないので、nginx の `client_max_body_size`（既定の 1MB）は変えない。後から足す場合は、次を先に決める。

- 「集めない情報」（3 章）と「企業に連絡先を見せない」（5 章）の決定をどう変えるか。
- 受け取るのは PDF だけ・1 人に 1 つにし、大きさの上限（例: 5MB）を nginx・PHP・Laravel の validation の 3 か所でそろえる。SPA でも送る前に大きさを確かめる（nginx が断ったときの response は JSON ではないため）。
- 外から直接見えない disk（`local`。`storage/app/private`）に保存し、download は API の Policy を通す。アカウント削除で消す。
- 証明写真を足す場合は、SPA で縮めてから送る。
- API client をファイルの送信に対応させる。
