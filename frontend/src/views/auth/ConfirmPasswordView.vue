<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import * as authApi from '@/api/auth';
import AlertMessage from '@/components/AlertMessage.vue';
import InputError from '@/components/InputError.vue';
import InputLabel from '@/components/InputLabel.vue';
import MutedText from '@/components/MutedText.vue';
import PrimaryButton from '@/components/PrimaryButton.vue';
import TextInput from '@/components/TextInput.vue';
import { useApiForm } from '@/composables/useApiForm';
import GuestLayout from '@/layouts/GuestLayout.vue';
import { safeRedirectPath } from '@/router/redirect';

const route = useRoute();
const router = useRouter();

const { data, errors, error, processing, submit, reset } = useApiForm({ password: '' });

async function onSubmit(): Promise<void> {
    await submit(authApi.confirmPassword, {
        // 423 の handler（main.ts）が `?redirect=` に元の画面を入れて送ってくる（§5.2）。
        // 戻る必要の無い確認画面を history に残さないよう replace する。
        onSuccess: async () => {
            await router.replace(safeRedirectPath(route.query.redirect) ?? { name: 'dashboard' });
        },
    });

    reset('password');
}
</script>

<template>
    <GuestLayout>
        <MutedText class="mb-4">
            この操作を続けるには、パスワードを入力してください。
        </MutedText>

        <AlertMessage
            v-if="error"
            class="mb-4"
        >
            {{ error.message }}
        </AlertMessage>

        <form @submit.prevent="onSubmit">
            <div>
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
                    autofocus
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

            <PrimaryButton
                class="mt-6 w-full"
                :disabled="processing"
            >
                確認
            </PrimaryButton>
        </form>
    </GuestLayout>
</template>
