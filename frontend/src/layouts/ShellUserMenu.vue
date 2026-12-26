<script setup lang="ts">
import Dropdown from '@/components/Dropdown.vue';
import DropdownLink from '@/components/DropdownLink.vue';
import type { ShellItem } from '@/layouts/useShell';

// user 名の button で開く menu（プロフィール・ログアウト）。desktop の幅で使う（携帯は ShellMenuPanel）。
// placement: below は上の bar の右端に置くとき、above は side の下端に置くとき（上に開き、button と同じ幅にする）。
// button は置かれた幅いっぱい（最大 16rem）にし、幅が足りないときは名前を省略表示にする。
withDefaults(
    defineProps<{
        userName: string;
        items: readonly ShellItem[];
        loggingOut: boolean;
        placement?: 'below' | 'above';
    }>(),
    { placement: 'below' },
);

defineEmits<{ logout: [] }>();
</script>

<template>
    <Dropdown
        :align="placement === 'above' ? 'left' : 'right'"
        :direction="placement === 'above' ? 'up' : 'down'"
        :width="placement === 'above' ? 'full' : '48'"
    >
        <template #trigger="{ open, contentId }">
            <button
                type="button"
                data-user-menu
                class="btn btn-ghost w-full max-w-64"
                :class="{ 'justify-between': placement === 'above' }"
                :aria-expanded="open ? 'true' : 'false'"
                :aria-controls="contentId"
            >
                <span class="min-w-0 truncate">{{ userName }}</span>

                <svg
                    class="-me-0.5 h-4 w-4 shrink-0"
                    :class="{ 'rotate-180': placement === 'above' }"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    aria-hidden="true"
                >
                    <path
                        fill-rule="evenodd"
                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                        clip-rule="evenodd"
                    />
                </svg>
            </button>
        </template>

        <template #content>
            <DropdownLink
                v-for="item in items"
                :key="item.key"
                :to="{ name: item.name }"
            >
                {{ item.label }}
            </DropdownLink>
            <DropdownLink
                :disabled="loggingOut"
                @click="$emit('logout')"
            >
                ログアウト
            </DropdownLink>
        </template>
    </Dropdown>
</template>
