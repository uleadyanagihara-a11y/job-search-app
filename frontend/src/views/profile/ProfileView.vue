<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { isApiError } from '@/api/client';
import * as profileApi from '@/api/profile';
import AlertMessage from '@/components/AlertMessage.vue';
import ContentCard from '@/components/ContentCard.vue';
import DividedCard from '@/components/DividedCard.vue';
import MutedText from '@/components/MutedText.vue';
import PageHeading from '@/components/PageHeading.vue';
import SecondaryButton from '@/components/SecondaryButton.vue';
import AuthenticatedLayout from '@/layouts/AuthenticatedLayout.vue';
import { useAuthStore } from '@/stores/auth';
import DeleteUserForm from '@/views/profile/DeleteUserForm.vue';
import UpdatePasswordForm from '@/views/profile/UpdatePasswordForm.vue';
import UpdateProfileInformationForm from '@/views/profile/UpdateProfileInformationForm.vue';

const auth = useAuthStore();

// 旧 page props の代わりに GET /api/profile で form を初期化し、auth store も同じ user にそろえる（§5.2）。
// 旧 props の `mustVerifyEmail` は返らないため、`email_verified_at === null` から導出する（phase0 §0.3）。
const loaded = ref(false);
const loadError = ref<string | null>(null);

async function load(): Promise<void> {
    loadError.value = null;

    try {
        await auth.syncFrom(profileApi.fetchProfile);
        loaded.value = true;
    } catch (caught) {
        if (!isApiError(caught)) {
            throw caught;
        }

        // 401 は client の handler が login へ送る。
        loadError.value = caught.message;
    }
}

onMounted(load);
</script>

<template>
    <AuthenticatedLayout>
        <template #header>
            <PageHeading>プロフィール</PageHeading>
        </template>

        <ContentCard v-if="loadError">
            <AlertMessage>プロフィールを読み込めませんでした。{{ loadError }}</AlertMessage>

            <SecondaryButton
                class="mt-4"
                @click="load"
            >
                再読み込み
            </SecondaryButton>
        </ContentCard>

        <!-- 3 つの区画を 1 枚の card に線で区切って並べる。見出し（h2）と左右の並びは各 form（SettingsSection）が持つ -->
        <DividedCard v-else-if="loaded">
            <!-- account 削除の直後は auth store の user が null になり、login へ遷移するまで描画しない。 -->
            <UpdateProfileInformationForm
                v-if="auth.user.value"
                :user="auth.user.value"
            />

            <UpdatePasswordForm />

            <DeleteUserForm />
        </DividedCard>

        <MutedText v-else>
            読み込み中…
        </MutedText>
    </AuthenticatedLayout>
</template>
