<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import * as authApi from '@/api/auth';
import AlertMessage from '@/components/AlertMessage.vue';
import MutedText from '@/components/MutedText.vue';
import PrimaryButton from '@/components/PrimaryButton.vue';
import StatusMessage from '@/components/StatusMessage.vue';
import TextLink from '@/components/TextLink.vue';
import { useApiForm } from '@/composables/useApiForm';
import GuestLayout from '@/layouts/GuestLayout.vue';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const { error, processing, submit } = useApiForm({});

// 旧 props の `status`（flash）の代わりに、API の message を同じ画面に表示する（§5.2）。
const status = ref<string | null>(null);

// メール認証 callback は失敗すると `?error=` 付きでここへ送る（§5.4）。
const CALLBACK_ERRORS: Record<string, string> = {
    'invalid-or-expired': '確認リンクが無効か、有効期限が切れています。確認メールを再送してください。',
    'user-mismatch': 'この確認リンクは、ログイン中のアカウントのものではありません。',
    'too-many-requests': '確認リンクを開く回数が多すぎます。しばらくしてから再度お試しください。',
};

const callbackError = computed(() => {
    const code = route.query.error;

    if (typeof code !== 'string') {
        return null;
    }

    return CALLBACK_ERRORS[code] ?? 'メールアドレスを確認できませんでした。';
});

async function resend(): Promise<void> {
    status.value = null;

    const sent = await submit(authApi.sendVerificationNotification, {
        onSuccess: (result) => {
            status.value = result.message;
        },
    });

    // 409 は別 tab 等で認証済みになっていた場合。user を取り直して dashboard へ進める。
    if (!sent && error.value?.code === 'conflict') {
        try {
            await auth.refresh();
        } catch {
            return;
        }

        if (auth.isVerified.value) {
            await router.replace({ name: 'dashboard' });
        }
    }
}

const loggingOut = ref(false);
const logoutFailed = ref(false);

// logout は link ではなく API 呼び出しの button にする（§3.3）。
async function logout(): Promise<void> {
    if (loggingOut.value) {
        return;
    }

    loggingOut.value = true;
    logoutFailed.value = false;

    try {
        await auth.logout();
        await router.push({ name: 'login' });
    } catch {
        logoutFailed.value = true;
    } finally {
        loggingOut.value = false;
    }
}
</script>

<template>
    <GuestLayout>
        <AlertMessage
            v-if="callbackError && !status"
            class="mb-4"
        >
            {{ callbackError }}
        </AlertMessage>

        <!-- 認証済みでも callback の失敗はここに表示する（guard が dashboard へ送らない）。再送は不要。 -->
        <template v-if="auth.isVerified.value">
            <MutedText>メールアドレスは確認済みです。</MutedText>

            <p class="mt-4 text-end">
                <TextLink :to="{ name: 'dashboard' }">
                    ダッシュボードへ
                </TextLink>
            </p>
        </template>

        <template v-else>
            <MutedText class="mb-4">
                ご登録ありがとうございます。お送りしたメールのリンクを開いて、メールアドレスを確認してください。メールが届いていない場合は、もう一度お送りします。
            </MutedText>

            <StatusMessage
                v-if="status"
                class="mb-4"
            >
                {{ status }}
            </StatusMessage>

            <AlertMessage
                v-if="error"
                class="mb-4"
            >
                {{ error.message }}
            </AlertMessage>

            <AlertMessage
                v-if="logoutFailed"
                class="mb-4"
            >
                ログアウトできませんでした。時間をおいて再度お試しください。
            </AlertMessage>

            <form @submit.prevent="resend">
                <PrimaryButton
                    class="w-full"
                    :disabled="processing"
                >
                    確認メールを再送信
                </PrimaryButton>
            </form>
        </template>

        <template
            v-if="!auth.isVerified.value"
            #footer
        >
            <TextLink
                :disabled="loggingOut"
                @click="logout"
            >
                ログアウト
            </TextLink>
        </template>
    </GuestLayout>
</template>
