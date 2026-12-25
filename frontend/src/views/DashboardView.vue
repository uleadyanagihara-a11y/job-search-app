<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import ContentCard from '@/components/ContentCard.vue';
import PageHeading from '@/components/PageHeading.vue';
import StatusMessage from '@/components/StatusMessage.vue';
import AuthenticatedLayout from '@/layouts/AuthenticatedLayout.vue';

const route = useRoute();

// メール認証 callback は成功すると `/dashboard?verified=1` へ送る（§5.4）。
const justVerified = computed(() => route.query.verified === '1');
</script>

<template>
    <AuthenticatedLayout>
        <template #header>
            <PageHeading>ダッシュボード</PageHeading>
        </template>

        <div class="py-12">
            <div class="mx-auto max-w-7xl sm:px-6 lg:px-8">
                <StatusMessage
                    v-if="justVerified"
                    class="mx-4 mb-4 sm:mx-0"
                >
                    メールアドレスの確認が完了しました。
                </StatusMessage>

                <ContentCard>
                    ログインしています。
                </ContentCard>
            </div>
        </div>
    </AuthenticatedLayout>
</template>
