const { Client, GatewayIntentBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const config = require('./config.json');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

const CHANNEL_ID = config.channelId;
const ROLES = config.roles;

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

// ------------------- Команда для отправки сообщения -------------------
client.on('messageCreate', async message => {
    if (message.author.bot) return;
    if (!message.content.startsWith('!')) return;

    const args = message.content.slice(1).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'roles') {
        // Проверяем права администратора
        if (!message.member.permissions.has('Administrator')) {
            return message.reply('❌ У вас нет прав на эту команду.');
        }

        // Отправляем сообщение в текущий канал
        await sendRoleMessage(message.channel);
        await message.delete(); // удаляем команду
    }
});

// ------------------- Обработка нажатий на кнопки -------------------
client.on('interactionCreate', async interaction => {
    if (!interaction.isButton()) return;
    if (!interaction.customId.startsWith('role_')) return;

    try {
        await interaction.deferReply({ ephemeral: true });

        const roleId = interaction.customId.replace('role_', '');
        console.log(`🔍 Ищем роль с ID: ${roleId}`);
        
        const role = interaction.guild.roles.cache.get(roleId);
        if (!role) {
            console.error(`❌ Роль ${roleId} не найдена на сервере.`);
            return interaction.editReply({ content: '❌ Роль не найдена. Проверьте ID.' });
        }

        const member = interaction.member;
        console.log(`👤 Пользователь ${member.user.tag}, роль ${role.name}`);

        // Проверяем, есть ли у бота право управлять этой ролью
        const botMember = interaction.guild.members.me;
        if (botMember.roles.highest.position <= role.position) {
            console.error(`❌ Роль бота (${botMember.roles.highest.name}) ниже или равна роли ${role.name}`);
            return interaction.editReply({
                content: `❌ Моя роль слишком низкая, чтобы управлять ролью **${role.name}**. Пожалуйста, поднимите мою роль выше.`
            });
        }

        if (member.roles.cache.has(roleId)) {
            await member.roles.remove(role);
            console.log(`✅ Роль ${role.name} убрана у ${member.user.tag}`);
            return interaction.editReply({ content: `✅ Роль **${role.name}** убрана.` });
        } else {
            await member.roles.add(role);
            console.log(`✅ Роль ${role.name} выдана ${member.user.tag}`);
            return interaction.editReply({ content: `✅ Роль **${role.name}** выдана.` });
        }
    } catch (error) {
        console.error('❌ Ошибка в обработчике:', error);
        await interaction.editReply({ content: `❌ Ошибка: ${error.message}` }).catch(console.error);
    }
});

// ------------------- Запуск бота -------------------
client.once('ready', () => {
    console.log(`✅ Бот ${client.user.tag} успешно запущен!`);
    console.log(`📌 Используйте команду !roles в нужном канале, чтобы отправить сообщение с ролями.`);
});

client.login(config.token);