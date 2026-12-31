FROM maven@sha256:99e61abcff91a9b1333463bd8451fb18495d6eba9250ac66a338b518f8278320
WORKDIR /seed
COPY pom.xml .
RUN mkdir -p src/test/java && echo 'import org.junit.jupiter.api.Test; class SeedTest { @Test void check(){} }' > src/test/java/SeedTest.java && mvn -B -Dmaven.repo.local=/approved test
