import { START_LOCATION, type Router } from 'vue-router';
import { onAuthStateOutdated, onCompanySuspended, onPasswordConfirmationRequired, onUnauthenticated } from '@/api/client';
import { routeAccess } from '@/router/guards';
import { useAuthStore } from '@/stores/auth';

/**
 * API の失敗のうち、どの画面で起きても同じ遷移をするもの（401・403 company_suspended・409 already_authenticated・
 * 403 email_unverified・423）の処理を登録する。
 * main.ts から呼ぶ。test で router を差し替えられるよう、router を引数で受ける。
 */
export function registerApiErrorHandlers(router: Router): void {
    // 401・403 company_suspended の処理が走った回数。auth store の取り直し中に増えたら、遷移はそちらに任せる
    // （onAuthStateOutdated。store の停止の印は guard が読むと消えるため、印ではなくこの回数で判定する）。
    let logoutHandled = 0;

    // session 切れ等で API が 401 を返したら、auth store を破棄して login へ送る。
    onUnauthenticated(() => {
        logoutHandled++;
        useAuthStore().clear();

        const current = router.currentRoute.value;

        if (routeAccess(current) === 'auth') {
            void router.replace({ name: 'login', query: { redirect: current.fullPath } });
        }
    });

    // ログイン中に所属企業が停止され、API が 403 company_suspended を返したら（server は logout 済み）、
    // auth store を破棄して login へ送り、停止された旨を出す（docs/domain-api-contract.md M2.2）。
    // 遷移先は router guard が決める（store の印を読んで `?company_suspended=1` の login へ送る）。
    // - login 画面の login API の失敗は、画面の alert が出すので印を付けず遷移もしない。
    // - 起動時（最初の遷移の途中）の GET /api/user で起きたら、ここでは遷移しない。最初の遷移の guard が印を読む。
    //   ここでも遷移すると 2 つの遷移が競い、guard の `?redirect=` 付きの login が勝って停止の旨が消える。
    onCompanySuspended(() => {
        logoutHandled++;
        const current = router.currentRoute.value;

        if (current.name === 'login') {
            useAuthStore().clear();

            return;
        }

        useAuthStore().clear({ companySuspended: true });

        if (current !== START_LOCATION) {
            void router.replace({ name: 'login', query: { company_suspended: '1' } });
        }
    });

    // 別の tab でログインした・メールアドレスを変えた等で、server の認証状態が auth store より新しい
    // （409 already_authenticated・403 email_unverified）。auth store を取り直し、今の画面へ遷移し直して
    // 遷移先は guard に決めさせる（ログイン済みなら guest の画面から dashboard、未確認なら verification.notice）。
    // 起動時（最初の遷移の途中）は遷移しない。最初の遷移の guard が取り直した auth store で同じ判定をする。
    onAuthStateOutdated(() => {
        void (async () => {
            const before = logoutHandled;

            try {
                await useAuthStore().refresh();
            } catch {
                // 取り直せなければ画面の error 表示に任せる（遷移し直しても同じ判定になるため）。
                return;
            }

            // 取り直しの間に別の API の 401・403 company_suspended の処理が走った、または取り直しの GET /api/user が
            // 403 company_suspended だった。遷移はそちらに任せる（取り直しの 401 は allowUnauthenticated で handler を
            // 呼ばないため数えず、振り直した guard が ?redirect= 付きの login へ送る）。ここでも確定済みの古い route へ force で遷移すると、処理中のその遷移を取り消し、
            // 停止の旨が消えることがある。
            if (logoutHandled !== before) {
                return;
            }

            const current = router.currentRoute.value;

            if (current !== START_LOCATION) {
                // `{ path: fullPath }` だと query・hash が落ちるため分けて渡す。
                await router.replace({ path: current.path, query: current.query, hash: current.hash, force: true });
            }
        })();
    });

    // password 再確認が必要な API が 423 を返したら、confirm-password へ送り、確認後に今の画面へ戻す。
    // form の入力は残らないため、戻った画面で操作をやり直してもらう（旧 RequirePassword の redirect と同じ）。
    onPasswordConfirmationRequired(() => {
        const current = router.currentRoute.value;

        if (current.name !== 'password.confirm') {
            void router.push({ name: 'password.confirm', query: { redirect: current.fullPath } });
        }
    });
}
