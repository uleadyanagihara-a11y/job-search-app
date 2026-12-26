<script setup lang="ts">
import ResponsiveNavLink from '@/components/ResponsiveNavLink.vue';
import type { ShellItem } from '@/layouts/useShell';

// 携帯の幅で「メニュー」の button から開く navigation。主な項目・user の情報・プロフィール・ログアウトを縦に並べる。
// 開閉（v-show）と id は呼び出し側（骨組み）が付ける。
defineProps<{
    items: readonly ShellItem[];
    settingsItems: readonly ShellItem[];
    user: { name: string; email: string } | null;
    loggingOut: boolean;
}>();

defineEmits<{ logout: [] }>();
</script>

<template>
    <div>
        <div class="space-y-1 pb-3 pt-2">
            <ResponsiveNavLink
                v-for="item in items"
                :key="item.key"
                :to="{ name: item.name }"
                :active="item.active"
            >
                {{ item.label }}
            </ResponsiveNavLink>
        </div>

        <div
            v-if="user"
            class="border-t border-line pb-1 pt-4"
        >
            <div class="px-4">
                <div class="text-base font-medium text-fg-strong">
                    {{ user.name }}
                </div>
                <div class="text-sm font-medium text-fg-subtle">
                    {{ user.email }}
                </div>
            </div>

            <div class="mt-3 space-y-1">
                <ResponsiveNavLink
                    v-for="item in settingsItems"
                    :key="item.key"
                    :to="{ name: item.name }"
                    :active="item.active"
                >
                    {{ item.label }}
                </ResponsiveNavLink>
                <ResponsiveNavLink
                    :disabled="loggingOut"
                    @click="$emit('logout')"
                >
                    ログアウト
                </ResponsiveNavLink>
            </div>
        </div>
    </div>
</template>
