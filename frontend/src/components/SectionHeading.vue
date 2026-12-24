<script setup lang="ts">
// 区画の見出し（h2）と説明。ContentCard の title が使う。form や Modal が自分で見出しを持つときにも使う。
// headingId は、区画や dialog の `aria-labelledby` から見出しを参照するときに渡す。
defineProps<{ title: string; description?: string; headingId?: string }>();
</script>

<template>
    <header>
        <h2
            :id="headingId"
            class="card-title text-fg-strong"
        >
            {{ title }}
        </h2>

        <p
            v-if="description"
            class="mt-1 text-sm text-fg-muted"
        >
            {{ description }}
        </p>
    </header>
</template>
