<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';
import * as authApi from '@/api/auth';
import * as profileApi from '@/api/profile';
import AlertMessage from '@/components/AlertMessage.vue';
import InputError from '@/components/InputError.vue';
import InputLabel from '@/components/InputLabel.vue';
import MutedText from '@/components/MutedText.vue';
import PrimaryButton from '@/components/PrimaryButton.vue';
import SavedStatus from '@/components/SavedStatus.vue';
import SectionHeading from '@/components/SectionHeading.vue';
import StatusMessage from '@/components/StatusMessage.vue';
import TextInput from '@/components/TextInput.vue';
import TextLink from '@/components/TextLink.vue';
import { useApiForm } from '@/composables/useApiForm';
import { useAuthStore } from '@/stores/auth';
import type { User } from '@/types/api';

// 旧 `usePage().props.auth.user` の代わりに、ProfileView が GET /api/profile で取った user（auth store）を受ける。
const props = defineProps<{ user: User }>();

const auth = useAuthStore();

const { data, errors, error, processing, recentlySuccessful, submit, reset } = useApiForm({
    name: props.user.name,
    email: props.user.email,
    current_password: '',
});

// email を変えるときだけ現在の password で本人確認する（docs/domain-api-contract.md M2.2）。
const changingEmail = computed(() => data.email !== props.user.email);
const currentPasswordInput = useTemplateRef<InstanceType<typeof TextInput>>('currentPasswordInput');

async function onSubmit(): Promise<void> {
    const saved = await submit(
        ({ current_password, ...rest }) =>
            profileApi.updateProfile(changingEmail.value ? { ...rest, current_password } : rest),
        {
            // layout の user 名や未認証の表示が古いまま残らないよう、更新済み user で auth store を更新する（§9）。
            onSuccess: (updated) => {
                auth.setUser(updated);
            },
        },
    );

    // password は成否にかかわらず残さない。誤りなら入れ直してもらう。
    reset('current_password');

    if (!saved && errors.value.current_password) {
        currentPasswordInput.value?.focus();
    }
}

// email を変えると server が email_verified_at を null に戻す。
const unverified = computed(() => props.user.email_verified_at === null);

// 旧 props の `status`（verification-link-sent）の代わりに、再送 API の message を表示する。
const resendForm = useApiForm({});
const verificationStatus = ref<string | null>(null);

async function resendVerification(): Promise<void> {
    verificationStatus.value = null;

    const sent = await resendForm.submit(authApi.sendVerificationNotification, {
        onSuccess: (result) => {
            verificationStatus.value = result.message;
        },
    });

    // 409 は別 tab 等で認証済みになっていた場合。user を取り直して未認証の表示を消す。
    if (!sent && resendForm.error.value?.code === 'conflict') {
        try {
            await auth.refresh();
        } catch {
            // 取り直せなくても 409 の message は表示済み。
        }
    }
}

const resendError = resendForm.error;
const resending = resendForm.processing;
</script>

<template>
    <section>
        <SectionHeading
            title="プロフィール情報"
            description="名前とメールアドレスを変更できます。"
        />

        <AlertMessage
            v-if="error"
            class="mt-6"
        >
            {{ error.message }}
        </AlertMessage>

        <form
            class="mt-6 space-y-6"
            @submit.prevent="onSubmit"
        >
            <div>
                <InputLabel
                    for="name"
                    value="名前"
                />

                <TextInput
                    id="name"
                    v-model="data.name"
                    type="text"
                    class="mt-1 block w-full"
                    required
                    autofocus
                    autocomplete="name"
                    :aria-invalid="errors.name ? 'true' : undefined"
                    :aria-describedby="errors.name ? 'name-error' : undefined"
                />

                <InputError
                    id="name-error"
                    class="mt-2"
                    :message="errors.name"
                />
            </div>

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

            <!-- required 属性は付けない。email の誤りと一緒に server の 422 で日本語の message を出すため -->
            <div v-if="changingEmail">
                <InputLabel
                    for="profile_current_password"
                    value="現在のパスワード"
                />

                <TextInput
                    id="profile_current_password"
                    ref="currentPasswordInput"
                    v-model="data.current_password"
                    type="password"
                    class="mt-1 block w-full"
                    autocomplete="current-password"
                    :aria-invalid="errors.current_password ? 'true' : undefined"
                    :aria-describedby="
                        errors.current_password ? 'profile_current_password-error' : 'profile_current_password-hint'
                    "
                />

                <MutedText
                    id="profile_current_password-hint"
                    class="mt-1"
                >
                    メールアドレスを変更するには、現在のパスワードを入力してください。変更すると、これまでのアドレスにお知らせを送ります。
                </MutedText>

                <InputError
                    id="profile_current_password-error"
                    class="mt-2"
                    :message="errors.current_password"
                />
            </div>

            <div v-if="unverified">
                <MutedText>
                    メールアドレスが確認されていません。
                    <!-- 旧 Link（method="post" as="button"）は API を呼ぶ button にする（§3.3）。 -->
                    <TextLink
                        :disabled="resending"
                        @click="resendVerification"
                    >
                        確認メールを再送信する
                    </TextLink>
                </MutedText>

                <StatusMessage
                    v-if="verificationStatus"
                    class="mt-2"
                >
                    {{ verificationStatus }}
                </StatusMessage>

                <AlertMessage
                    v-if="resendError"
                    class="mt-2"
                >
                    {{ resendError.message }}
                </AlertMessage>
            </div>

            <div class="flex items-center gap-4">
                <PrimaryButton :disabled="processing">
                    保存
                </PrimaryButton>

                <SavedStatus :show="recentlySuccessful" />
            </div>
        </form>
    </section>
</template>
