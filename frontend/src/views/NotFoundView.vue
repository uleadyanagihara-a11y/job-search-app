<script setup lang="ts">
import MutedText from '@/components/MutedText.vue';
import PageHeading from '@/components/PageHeading.vue';
import TextLink from '@/components/TextLink.vue';
</script>

<template>
    <section class="grid min-h-dvh place-content-center justify-items-center gap-3 px-4 py-10">
        <PageHeading>404</PageHeading>

        <MutedText>ページが見つかりませんでした。</MutedText>

        <TextLink :to="{ name: 'home' }">
            トップへ戻る
        </TextLink>
    </section>
</template>
