FROM node@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
RUN apk add --no-cache git
RUN npm pack opencode-linux-x64-musl@1.19.6 --ignore-scripts --silent > /tmp/name && \
    file=$(cat /tmp/name) && test "$(node -e "process.stdout.write(require('crypto').createHash('sha512').update(require('fs').readFileSync(process.argv[1])).digest('base64'))" "$file")" = "8hpOy4jogGewFDKDIyh4sLiDKsMKYmP0s6Y5xh2EgVgAkIjvj9sftxw2s9u6Ah4xKoUZ9nbu1Zbf4K03jL4qmg==" && \
    tar xzf "$file" && mv package/bin/opencode /usr/local/bin/ && rm "$file"

