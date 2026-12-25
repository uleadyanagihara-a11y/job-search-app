<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import * as authApi from '@/api/auth';
import AlertMessage from '@/components/AlertMessage.vue';
import Checkbox from '@/components/Checkbox.vue';
import InputError from '@/components/InputError.vue';
import InputLabel from '@/components/InputLabel.vue';
import PrimaryButton from '@/components/PrimaryButton.vue';
import StatusMessage from '@/components/StatusMessage.vue';
import TextInput from '@/components/TextInput.vue';
import TextLink from '@/components/TextLink.vue';
import { useApiForm } from '@/composables/useApiForm';
import GuestLayout from '@/layouts/GuestLayout.vue';
import { navigateAfterLogin } from '@/router/redirect';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const { data, errors, error, processing, submit, reset } = useApiForm(
    {
        email: '',
        password: '',
        remember: false,
    },
    { fieldsWithoutError: ['remember'] },
);

// reset-password 成功時に、現在の履歴エントリから通知を受け取る（§5.2）。
const resetStatus: unknown = window.history.state?.status;
const passwordResetStatus = typeof resetStatus === 'string' ? resetStatus : null;

// 未ログインでメール認証リンクを開くと、Laravel の callback がここへ送る（§5.4）。
const verificationRequired = computed(() => route.query.verification_required === '1');

// 所属企業が停止されていることを、`message` に依存せず固定文言で伝える（docs/domain-api-contract.md M2.2）。
// - login API が 403 company_suspended を返したとき
// - ログイン中（起動時の GET /api/user を含む）に停止され、?company_suspended=1 で送られてきたとき（src/router/apiErrorHandlers.ts）。
//   login を試して別の error が出たら、そちらの alert だけにする。
const companySuspendedOnLogin = computed(() => error.value?.code === 'company_suspended');
const companySuspended = computed(
    () => companySuspendedOnLogin.value || (route.query.company_suspended === '1' && !error.value),
);
const otherError = computed(() => (companySuspendedOnLogin.value ? null : error.value));

async function onSubmit(): Promise<void> {
    await submit(authApi.login, {
        onSuccess: async (result) => {
            auth.setUser(result.data);
            await navigateAfterLogin(router, result.meta.redirect_to, route.query.redirect);
        },
    });

    reset('password');
}
</script>

<template>
    <GuestLayout>
        <StatusMessage
            v-if="passwordResetStatus"
            class="mb-4"
        >
            {{ passwordResetStatus }}
        </StatusMessage>

        <StatusMessage
            v-if="verificationRequired"
            tone="neutral"
            class="mb-4"
        >
            メールアドレスの確認を完了するには、ログインしてください。
        </StatusMessage>

        <AlertMessage
            v-if="companySuspended"
            class="mb-4"
        >
            この企業アカウントは現在利用できません。運営にお問い合わせください。
        </AlertMessage>

        <AlertMessage
            v-if="otherError"
            class="mb-4"
        >
            {{ otherError.message }}
        </AlertMessage>

        <form @submit.prevent="onSubmit">
            <div>
                <InputLabel
                    for="email"
                    value="メールアドレス"
                />

                <TextInput
                    id="email"
                    v-model="data.email"
                    type="email"
                    class="mt-1 block w-full"
                    required
                    autofocus
                    autocomplete="username"
                    :aria-invalid="errors.email ? 'true' : undefined"
                    :aria-describedby="errors.email ? 'email-error' : undefined"
                />

                <InputError
                    id="email-error"
                    class="mt-2"
                    :message="errors.email"
                />
            </div>

            <div class="mt-4">
                <InputLabel
                    for="password"
                    value="パスワード"
                />

                <TextInput
                    id="password"
                    v-model="data.password"
                    type="password"
                    class="mt-1 block w-full"
                    required
                    autocomplete="current-password"
                    :aria-invalid="errors.password ? 'true' : undefined"
                    :aria-describedby="errors.password ? 'password-error' : undefined"
                />

                <InputError
                    id="password-error"
                    class="mt-2"
                    :message="errors.password"
                />
            </div>

            <div class="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <Checkbox
                    v-model="data.remember"
                    name="remember"
                >
                    ログインしたままにする
                </Checkbox>

                <TextLink :to="{ name: 'password.request' }">
                    パスワードをお忘れの方
                </TextLink>
            </div>

            <PrimaryButton
                class="mt-6 w-full"
                :disabled="processing"
            >
                ログイン
            </PrimaryButton>
        </form>

        <template #footer>
            はじめての方は
            <TextLink :to="{ name: 'register', query: route.query }">
                アカウントを作成
            </TextLink>
        </template>
    </GuestLayout>
</template>
