const { Client, GatewayIntentBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

// Токен и канал из переменных окружения
const TOKEN = process.env.TOKEN;
const CHANNEL_ID = process.env.CHANNEL_ID; // опционально

// Список ролей (можно хранить прямо в коде – они не секретны)
const ROLES = [
    { id: '1515385998727446724', label: 'FIB', emoji: '🕵️', description: 'Федеральное бюро расследований' },
    { id: '1515385998727446725', label: 'LSCSD', emoji: '🚑', description: 'Служба шерифа округа Лос-Сантос' },
    { id: '1515385998727446726', label: 'LSPD', emoji: '🚔', description: 'Полиция Лос-Сантоса' },
    { id: '1515385998727446727', label: 'SANG', emoji: '⚔️', description: 'Национальная гвардия Сан-Андреас' },
    { id: '1515385998727446723', label: 'WN', emoji: '📰', description: 'Новостной канал Weazel News' },
    { id: '1515385998727446721', label: 'GOV', emoji: '🏛️', description: 'Правительство штата' }
];

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// ------------------- Вспомогательные функции -------------------

function createRoleButtons() {
    const rows = [];
    let currentRow = new ActionRowBuilder();

    ROLES.forEach((role, index) => {
        if (index > 0 && index % 5 === 0) {
            rows.push(currentRow);
            currentRow = new ActionRowBuilder();
        }

        const button = new ButtonBuilder()
            .setCustomId(`role_${role.id}`)
            .setLabel(role.label)
            .setStyle(ButtonStyle.Primary)
            .setEmoji(role.emoji);

        currentRow.addComponents(button);
    });

    if (currentRow.components.length > 0) rows.push(currentRow);
    return rows;
}

function createRoleEmbed() {
    const embed = new EmbedBuilder()
        .setTitle('🎯 Выбор государственных структур')
        .setDescription('Нажмите на кнопку, чтобы получить или убрать роль:')
        .setColor('#2b2d31')
        .setTimestamp()
        .setFooter({ text: 'Ваш сервер' });

    ROLES.forEach(role => {
        embed.addFields({
            name: `${role.emoji} ${role.label}`,
            value: role.description || 'Нажмите для переключения',
            inline: true
        });
    });

    return embed;
}

async function sendRoleMessage(channel) {
    try {
        const embed = createRoleEmbed();
        const rows = createRoleButtons();

        await channel.send({
            embeds: [embed],
            components: rows
        });
        console.log('✅ Сообщение с ролями отправлено!');
    } catch (error) {
        console.error('❌ Ошибка отправки:', error);
    }
}

// ------------------- Команда !roles -------------------
client.on('messageCreate', async message => {
    if (message.author.bot) return;
    if (!message.content.startsWith('!')) return;

    const args = message.content.slice(1).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'roles') {
        if (!message.member.permissions.has('Administrator')) {
            return message.reply('❌ У вас нет прав на эту команду.');
        }

        await sendRoleMessage(message.channel);
        await message.delete();
    }
});

// ------------------- Обработка нажатий на кнопки -------------------
client.on('interactionCreate', async interaction => {
    if (!interaction.isButton()) return;
    if (!interaction.customId.startsWith('role_')) return;

    try {
        await interaction.deferReply({ ephemeral: true });

        const roleId = interaction.customId.replace('role_', '');
        const role = interaction.guild.roles.cache.get(roleId);

        if (!role) {
            return interaction.editReply({ content: '❌ Роль не найдена. Обратитесь к администратору.' });
        }

        const member = interaction.member;

        // Проверка иерархии ролей
        const botMember = interaction.guild.members.me;
        if (botMember.roles.highest.position <= role.position) {
            return interaction.editReply({
                content: `❌ Моя роль слишком низкая, чтобы управлять ролью **${role.name}**. Поднимите мою роль выше.`
            });
        }

        if (member.roles.cache.has(roleId)) {
            await member.roles.remove(role);
            return interaction.editReply({ content: `✅ Роль **${role.name}** убрана.` });
        } else {
            await member.roles.add(role);
            return interaction.editReply({ content: `✅ Роль **${role.name}** выдана.` });
        }
    } catch (error) {
        console.error('❌ Ошибка в обработчике:', error);
        await interaction.editReply({ content: `❌ Ошибка: ${error.message}` });
    }
});

// ------------------- Автоматическая отправка при старте (опционально) -------------------
client.once('ready', async () => {
    console.log(`✅ Бот ${client.user.tag} запущен!`);
    console.log(`📌 Используйте команду !roles в нужном канале.`);

    if (CHANNEL_ID) {
        try {
            const channel = await client.channels.fetch(CHANNEL_ID);
            if (channel) {
                await sendRoleMessage(channel);
                console.log(`✅ Автоматическая отправка в канал ${CHANNEL_ID}`);
            }
        } catch (e) {
            console.log('⚠️ Не удалось отправить автоматическое сообщение:', e.message);
        }
    }
});

// Запуск
client.login(TOKEN);