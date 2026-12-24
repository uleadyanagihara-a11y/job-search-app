<script setup lang="ts">
import { ref } from 'vue';
import * as authApi from '@/api/auth';
import AlertMessage from '@/components/AlertMessage.vue';
import InputError from '@/components/InputError.vue';
import InputLabel from '@/components/InputLabel.vue';
import MutedText from '@/components/MutedText.vue';
import PrimaryButton from '@/components/PrimaryButton.vue';
import StatusMessage from '@/components/StatusMessage.vue';
import TextInput from '@/components/TextInput.vue';
import TextLink from '@/components/TextLink.vue';
import { useApiForm } from '@/composables/useApiForm';
import GuestLayout from '@/layouts/GuestLayout.vue';

const { data, errors, error, processing, submit } = useApiForm({ email: '' });

// 旧 props の `status`（flash）の代わりに、API の message を同じ画面に表示する（§5.2）。
// user の有無にかかわらず同じ message が返る（account enumeration 対策）。
const status = ref<string | null>(null);

async function onSubmit(): Promise<void> {
    status.value = null;

    await submit(authApi.sendPasswordResetLink, {
        onSuccess: (result) => {
            status.value = result.message;
        },
    });
}
</script>

<template>
    <GuestLayout>
        <MutedText class="mb-4">
            登録したメールアドレスを入力してください。パスワードを再設定するためのリンクをお送りします。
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

            <PrimaryButton
                class="mt-6 w-full"
                :disabled="processing"
            >
                再設定リンクを送信
            </PrimaryButton>
        </form>

        <template #footer>
            <TextLink :to="{ name: 'login' }">
                ログインに戻る
            </TextLink>
        </template>
    </GuestLayout>
</template>
